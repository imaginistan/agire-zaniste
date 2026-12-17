/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import type { PointerEvent as ReactPointerEvent, Ref } from "react";
import { ArtShapes, KeycapShapes, lightArtByName } from "@/components/art/light-art";
import { PAPER_VARS } from "@/components/art/light/types";
import { LOOM_YARN } from "@/engine/lesson-loom";
import { GROUND_COLOUR, POSTER_HEIGHT, POSTER_WIDTH, inkLetter, itemSize, type Poster, type PosterItem } from "@/engine/poster";
import type { PosterWord } from "@/components/poster/poster-words";

/** A picture side on the canvas is the box of its item; light art is drawn on 120 units. */
const ART_BOX = 120;

function Item({ item, poster, word, dir, selected, onPointerDown }: { item: PosterItem; poster: Poster; word: PosterWord | undefined; dir: "ltr" | "rtl"; selected: boolean; onPointerDown?: (e: ReactPointerEvent, id: string) => void }) {
  const size = itemSize(item);
  const ink = LOOM_YARN[inkLetter(item.ink, poster.ground)];
  const half = size / 2;
  const box = item.kind === "word" ? { w: Math.max(size, (word?.text.length ?? 1) * size * 0.62), h: size * 1.2 } : { w: size, h: size };
  return (
    <g transform={`translate(${item.x} ${item.y}) rotate(${item.rotation})`} data-poster-item={item.id} onPointerDown={onPointerDown ? (e) => onPointerDown(e, item.id) : undefined} style={onPointerDown ? { cursor: "grab", touchAction: "none" } : undefined}>
      {/* A generous, invisible grip so small items are easy to catch. */}
      {onPointerDown ? <rect x={-box.w / 2 - 12} y={-box.h / 2 - 12} width={box.w + 24} height={box.h + 24} fill="transparent" /> : null}
      {item.kind === "word" ? (
        <text textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight={800} fill={ink} direction={dir}>
          {word?.text ?? item.wordId}
        </text>
      ) : (
        // Light art on a light ground (wool) is recoloured with the paper tokens, as in paper mode.
        <g
          transform={`translate(${-half} ${-half}) scale(${size / ART_BOX})`}
          fill="none"
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          data-poster-art={word?.digit ? `digit-${word.digit}` : (word?.art ?? "missing")}
          style={poster.ground === "wool" ? PAPER_VARS : undefined}
        >
          {word?.digit ? <KeycapShapes shown={word.digit} /> : <ArtShapes def={word?.art ? lightArtByName(word.art) : undefined} />}
        </g>
      )}
      {selected ? <rect x={-box.w / 2 - 6} y={-box.h / 2 - 6} width={box.w + 12} height={box.h + 12} fill="none" stroke={poster.ground === "wool" ? "#2a1f1a" : "#ffffff"} strokeWidth="2" strokeDasharray="6 5" rx="6" /> : null}
    </g>
  );
}

/** The poster as an SVG: the same drawing for the editor, the exhibit and the finished view. */
export function PosterArt({
  poster,
  words,
  dir,
  selectedId,
  onPointerDown,
  svgRef,
  className,
  label,
}: {
  poster: Poster;
  words: Map<string, PosterWord>;
  dir: "ltr" | "rtl";
  selectedId?: string | null;
  onPointerDown?: (e: ReactPointerEvent, id: string) => void;
  svgRef?: Ref<SVGSVGElement>;
  className?: string;
  label: string;
}) {
  return (
    <svg ref={svgRef} viewBox={`0 0 ${POSTER_WIDTH} ${POSTER_HEIGHT}`} className={className} role="img" aria-label={label} data-poster-ground={poster.ground}>
      <rect width={POSTER_WIDTH} height={POSTER_HEIGHT} fill={GROUND_COLOUR[poster.ground]} />
      {poster.items.map((item) => (
        <Item key={item.id} item={item} poster={poster} word={words.get(item.wordId)} dir={dir} selected={item.id === selectedId} onPointerDown={onPointerDown} />
      ))}
    </svg>
  );
}
