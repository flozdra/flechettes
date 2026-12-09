import { computeGameState } from "~/core/engine";
import {
  DEFAULT_CRICKET_TARGETS,
  DEFAULT_HALVE_IT_SEQUENCE,
} from "~/core/presets";
import type {
  Game,
  GameEvent,
  SectionId,
  ThrowCoordinates,
} from "~/core/types";

/*
|--------------------------------------------------------------------------
| Pure conversion of v1/v2 localStorage games into the event log.
| No I/O here: see ./run.ts for the IndexedDB side.
|--------------------------------------------------------------------------
*/

/** Keys written by the v1/v2 app: `double-out-<ts>`, `cricket-<ts>`, `halve-it-<ts>`. */
export const LEGACY_KEY_PREFIXES = ["double-out-", "cricket-", "halve-it-"];

const SECTION_ID_RE = /^(OUT|SB|DB|[SDT](?:[1-9]|1\d|20))$/;

type LegacyThrow = { sectionId: SectionId; coordinates: ThrowCoordinates };

export type LegacyGameDraft = {
  legacyKey: string;
  createdAt: Date;
  mode: Game["mode"];
  config: Game["config"];
  playerNames: string[];
  /** One entry per turn, in play order. The last one may be the open turn. */
  turns: LegacyThrow[][];
};

export type ParseResult =
  | { ok: true; draft: LegacyGameDraft }
  | { ok: false; reason: string };

export type EventDraft = Omit<GameEvent, "id" | "gameId">;

function fail(reason: string): ParseResult {
  return { ok: false, reason };
}

/** Returns null if any record is malformed. */
function parseRecords(records: unknown): LegacyThrow[] | null {
  if (!Array.isArray(records)) return null;
  const throws: LegacyThrow[] = [];
  for (const record of records) {
    const id = record?.dartThrow?.id;
    if (typeof id !== "string" || !SECTION_ID_RE.test(id)) return null;
    throws.push({
      sectionId: id as SectionId,
      coordinates: record.coordinates as ThrowCoordinates,
    });
  }
  return throws;
}

/**
 * Parse one raw localStorage value.
 * v1 stored `players` as objects with their own throws per round;
 * v2 stores player names and a flat list of turns (same rule as the old app).
 */
export function parseLegacyGame(legacyKey: string, raw: unknown): ParseResult {
  if (!raw || typeof raw !== "object") return fail("donnée invalide");
  const g = raw as Record<string, unknown>;

  if (typeof g.createdAt !== "number") return fail("date de création manquante");
  if (!Array.isArray(g.players) || g.players.length === 0)
    return fail("joueurs manquants");

  const isV1 = typeof g.players[0] === "object";
  const playerNames: unknown[] = isV1
    ? g.players.map((p: { name?: unknown }) => p?.name)
    : g.players;
  if (
    playerNames.some((n) => typeof n !== "string" || n.trim() === "") ||
    new Set(playerNames).size !== playerNames.length
  ) {
    return fail("noms de joueurs invalides ou en double");
  }

  let rawTurns: unknown[];
  if (isV1) {
    if (typeof g.round !== "number") return fail("round manquant (v1)");
    rawTurns = [];
    for (let i = 0; i < g.round; i++) {
      for (const player of g.players) {
        if (player.throws?.[i]) rawTurns.push(player.throws[i]);
      }
    }
  } else {
    rawTurns = Array.isArray(g.throws) ? g.throws : [];
  }
  const turns = rawTurns.map(parseRecords);
  if (turns.some((t) => t === null)) return fail("lancer invalide");

  let mode: Game["mode"];
  let config: Game["config"];
  if (legacyKey.startsWith("double-out-")) {
    const startingScore = (g.initialScore ?? g.score) as 301 | 501 | undefined; // v1 used `score`
    if (startingScore !== 301 && startingScore !== 501)
      return fail("score de départ inconnu");
    mode = startingScore === 501 ? "501" : "301";
    config = {
      startingScore,
      doubleOut: isV1 ? false : Boolean(g.endWithDouble),
    };
  } else if (legacyKey.startsWith("cricket-")) {
    mode = "cricket";
    config = { targets: structuredClone(DEFAULT_CRICKET_TARGETS) };
  } else if (legacyKey.startsWith("halve-it-")) {
    mode = "halve_it";
    config = { targetSequence: structuredClone(DEFAULT_HALVE_IT_SEQUENCE) };
  } else {
    return fail("type de partie inconnu");
  }

  return {
    ok: true,
    draft: {
      legacyKey,
      createdAt: new Date(g.createdAt),
      mode,
      config,
      playerNames: playerNames as string[],
      turns: turns as LegacyThrow[][],
    },
  };
}

/**
 * Build the event log for a draft, given the real player ids (same order as the names).
 *
 * - Every turn except the last one was confirmed in the old app.
 * - The last turn is confirmed only if the game was finished (winner): otherwise it stays open.
 * - An empty last turn is the open turn the old app pushed after a confirmation: no event.
 */
export function buildLegacyEvents(
  draft: LegacyGameDraft,
  playerIds: number[],
): { events: EventDraft[]; winnerId: number | null } {
  const playerIdOf = (turnIndex: number) =>
    playerIds[turnIndex % playerIds.length];
  const turns = draft.turns.length > 0 ? draft.turns : [[]];
  const last = turns.length - 1;
  const now = new Date();

  const events: EventDraft[] = [];
  turns.forEach((throws, i) => {
    const playerId = playerIdOf(i);
    throws.forEach((t, j) =>
      events.push({
        type: "throw_recorded",
        createdAt: now,
        payload: {
          playerId,
          sectionId: t.sectionId,
          coordinates: t.coordinates,
          throwIndex: (j + 1) as 1 | 2 | 3,
        },
      }),
    );
    if (i < last) {
      events.push({
        type: "turn_confirmed",
        createdAt: now,
        payload: { playerId },
      });
    }
  });

  const lastHasThrows = turns[last].length > 0;
  if (lastHasThrows) {
    const withConfirm: EventDraft[] = [
      ...events,
      {
        type: "turn_confirmed",
        createdAt: now,
        payload: { playerId: playerIdOf(last) },
      },
    ];
    const finished = computeGameState(
      {
        id: 0,
        mode: draft.mode,
        playerIds,
        winnerId: null,
        createdAt: draft.createdAt,
        config: draft.config,
      } as Game,
      withConfirm as GameEvent[],
    ).isFinished;
    if (finished) {
      return { events: withConfirm, winnerId: winnerOf(draft, playerIds, withConfirm) };
    }
  }

  return { events, winnerId: winnerOf(draft, playerIds, events) };
}

function winnerOf(
  draft: LegacyGameDraft,
  playerIds: number[],
  events: EventDraft[],
): number | null {
  return computeGameState(
    {
      id: 0,
      mode: draft.mode,
      playerIds,
      winnerId: null,
      createdAt: draft.createdAt,
      config: draft.config,
    } as Game,
    events as GameEvent[],
  ).winnerId;
}
