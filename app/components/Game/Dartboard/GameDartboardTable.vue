<script lang="ts" setup>
import {
  Colors,
  type Section,
  type SectionId,
  type ThrowCoordinates,
  type ThrowInTurn,
} from "~/core/types";
import { Sections } from "~/core/sections";

const props = defineProps<{
  disabled?: boolean;
  hits: ThrowInTurn[];
  highlights?: SectionId[];
  /** Only display cricket numbers */
  onlyCricket?: boolean;
}>();

const emit = defineEmits<{
  hit: [section: Section, coordinates: ThrowCoordinates];
}>();

const settings = useSettings();
const sounds = useSounds();

/**
 * Emit a new hit event with dummy coordinates (0,0) since this is not a dartboard
 */
function emitNewHit(section: Section) {
  const coordinates = { x: -100, y: -100 };
  emit("hit", section, coordinates);
  sounds.hitDart.play();
}

/**
 * Define the attributes for each button of the table
 */
function getAttributes(section: Section) {
  const highlightEnabled =
    settings.value.highlightNumbers && props.highlights?.length;

  const isHighlighted =
    highlightEnabled &&
    props.highlights.includes(section.id) &&
    section.id !== "OUT";

  const backgroundColor =
    section.id === "DB" || section.id.startsWith("T")
      ? Colors.Red
      : section.id === "SB" || section.id.startsWith("D")
        ? Colors.Green
        : Colors.Black;

  return {
    class: [
      "flex items-center justify-center text-lg sm:text-xl md:text-2xl transition-transform p-1",
      props.disabled
        ? "opacity-40"
        : "active:scale-105 active:-m-px active:border active:z-10",
      ...(highlightEnabled ? [isHighlighted ? "ring-2" : "opacity-50"] : []),
    ],
    disabled: props.disabled,
    touchAction: "manipulation",
    style: { backgroundColor: backgroundColor + "CC" }, // Opacity 80%
    onClick: () => emitNewHit(section),
  };
}

const SimpleSections = computed(() => {
  return Object.values(Sections)
    .filter(({ id }) => id.startsWith("S") && id !== "SB")
    .filter(({ score }) => (props.onlyCricket ? score >= 15 : true))
    .reverse();
});
const DoubleSections = computed(() => {
  return Object.values(Sections)
    .filter(({ id }) => id.startsWith("D") && id !== "DB")
    .filter(({ score }) => (props.onlyCricket ? score >= 30 : true))
    .reverse();
});
const TripleSections = computed(() => {
  return Object.values(Sections)
    .filter(({ id }) => id.startsWith("T"))
    .filter(({ score }) => (props.onlyCricket ? score >= 45 : true))
    .reverse();
});
</script>

<template>
  <div class="gap-0.5 grid grid-cols-3 text-center">
    <!-- First column -->
    <div class="gap-0.5 grid grid-cols-2">
      <button class="col-span-2" v-bind="getAttributes(Sections.OUT)">
        {{ Sections.OUT.id }}
      </button>
      <button
        v-for="section in SimpleSections"
        :key="section.id"
        v-bind="getAttributes(section)"
      >
        {{ section.id }}
      </button>
    </div>

    <!-- Second column -->
    <div class="gap-0.5 grid grid-cols-2">
      <button class="col-span-2" v-bind="getAttributes(Sections.SB)">
        {{ Sections.SB.id }}
      </button>
      <button
        v-for="section in DoubleSections"
        :key="section.id"
        v-bind="getAttributes(section)"
      >
        {{ section.id }}
      </button>
    </div>

    <!-- Third column -->
    <div class="gap-0.5 grid grid-cols-2">
      <button class="col-span-2" v-bind="getAttributes(Sections.DB)">
        {{ Sections.DB.id }}
      </button>
      <button
        v-for="section in TripleSections"
        :key="section.id"
        v-bind="getAttributes(section)"
      >
        {{ section.id }}
      </button>
    </div>
  </div>
</template>
