import React from 'react'

const GlobalStyles = () => {
  return (
    <div>
      <style>{`
:root {
  --factor: 1;
}

.fp_feature_filter {
  font-weight: 300;
  font-size: 0.9167rem;
  max-height: 1000px;
  overflow: auto;
  clear: both;
}

.fp_feature_filter h3 {
  margin: 6px 0 2px;
  font-size: 0.9167rem;
}

.fp_feature_filter input {
  margin: 0 2px 0 0;
}

.fp_feature_filter input[type='text'] {
  width: calc(100% - 30px);
  max-width: 200px;
  box-sizing: border-box;
}

.fp_feature_filter form {
  display: flex;
  align-items: center;
  gap: 4px;
}

.fp_feature_filter span {
  white-space: nowrap;
  cursor: pointer;
}

.fp_filter_panel {
  padding: 4px;
}

.fp_top_row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}

.fp_top_row .fp_feature_filter {
  flex: 1;
  min-width: 0;
}

.fp_clear_button {
  cursor: pointer;
  font-size: 0.8333rem;
  color: #666;
  white-space: nowrap;
  flex-shrink: 0;
}

.fp_more_link {
  width: 100%;
  text-align: center;
  margin-top: 10px;
  cursor: pointer;
  font-style: italic;
  font-size: 0.8333rem;
}

.fp_feature_row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.fp_feature_row > * {
  flex-shrink: 0;
}

.fp_feature_row > .fp_feature_name {
  flex-shrink: 1;
  min-width: 0;
  max-width: 20rem;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Phone held upright: choices in two columns, so the right half isn't empty. */
@media (max-width: 639px) {
  .fp_options {
    columns: 2;
    column-gap: 12px;
  }
  .fp_options .fp_feature_row {
    break-inside: avoid;
  }
}

/* No room and no hover text on a phone: long names wrap instead of being cut off. */
@media (max-width: 639px), (hover: none) {
  .fp_feature_row {
    align-items: flex-start;
    margin-bottom: 3px;
  }
  .fp_feature_row > input {
    margin-top: 3px;
  }
  .fp_feature_filter .fp_feature_row > .fp_feature_name {
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.25;
  }
}

.fp_none {
  color: #aaa;
}

.fp_dark .fp_none {
  color: #71717a;
}

.fp_dark .fp_clear_button,
.fp_dark .fp_feature_count,
.fp_dark .fp_range_label {
  color: #a1a1aa;
}

.fp_dark .fp_range_chosen {
  color: #a5b4fc;
}

.fp_dark .fp_feature_filter {
  font-weight: 400;
}

.fp_dark .fp_feature_filter input {
  accent-color: #4f46e5;
}

.fp_dark .fp_range_track:not(.fp_range_on) {
  background: #52525b;
}

/* On a computer, or a phone held sideways (the \`short\` variant in globals.css): use the width. */
@media (min-width: 1024px), (orientation: landscape) and (max-height: 600px) and (max-width: 1023px) {
  .fp_wide .fp_filter_panel {
    display: flex;
    flex-wrap: wrap;
    column-gap: 16px;
  }

  .fp_wide .fp_filter_panel > * {
    flex: 1 1 auto;
    min-width: 0;
  }

  .fp_wide .fp_filter_panel > :empty {
    display: none;
  }

  /* The years get a line of their own, with the choices side by side below. (The first child holds these styles.) */
  .fp_wide .fp_filter_panel > :first-child,
  .fp_wide .fp_range {
    flex-basis: 100%;
    max-width: none;
  }
}

.fp_range {
  max-width: 24rem;
  padding: 0 10px 4px;
}

.fp_range h3 {
  margin: 6px -10px 2px;
  font-size: 0.9167rem;
}

.fp_range_label {
  margin-left: 4px;
  color: gray;
}

.fp_range_chosen {
  color: #4f46e5;
}

/* The padding makes it easier to hit; the margin keeps the graph from moving when it appears. */
.fp_range_all {
  position: relative;
  z-index: 3;
  margin: -8px 0;
  padding: 8px 10px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 400;
  text-decoration: underline;
  cursor: pointer;
}

.fp_range_bars {
  display: block;
  width: 100%;
  height: 22px;
}

.fp_range_area {
  position: relative;
  cursor: pointer;
}

.fp_range_tip {
  position: absolute;
  top: -2px;
  z-index: 3;
  padding: 1px 6px;
  border-radius: 4px;
  background: #27272a;
  color: #fff;
  font-size: 0.8rem;
  white-space: nowrap;
  pointer-events: none;
}

.fp_dark .fp_range_tip {
  background: #e4e4e7;
  color: #18181b;
}

.fp_range_mark {
  position: relative;
  height: 17px;
  font-size: 0.8rem;
  line-height: 17px;
  color: #047857;
  pointer-events: none;
}

.fp_range_mark span {
  position: absolute;
  white-space: nowrap;
}

.fp_dark .fp_range_mark {
  color: #6ee7b7;
}

/* The years between the handles, from the top of the bars down. The handles lie above it. */
.fp_range_grab {
  position: absolute;
  top: 0;
  bottom: 0;
  min-width: 40px;
  transform: translateX(-50%);
  border-radius: 4px;
  background: #6366f126;
  cursor: grab;
  touch-action: pan-y;
}

.fp_range_grab:hover {
  background: #6366f140;
}

.fp_range_grab:active {
  cursor: grabbing;
}

.fp_range_track {
  pointer-events: none;
}

.fp_range_slider {
  position: relative;
  pointer-events: none;
  height: 22px;
}

.fp_range_track {
  position: absolute;
  top: 9px;
  left: 0;
  right: 0;
  height: 4px;
  border-radius: 2px;
  background: #d4d4d8;
}

.fp_range_on {
  background: #6366f1;
}

/* Two sliders on one track: only their handles take the pointer. */
.fp_range_slider input {
  position: absolute;
  left: -9px;
  width: calc(100% + 18px);
  height: 22px;
  margin: 0;
  background: none;
  pointer-events: none;
  -webkit-appearance: none;
  appearance: none;
}

.fp_range_slider input::-webkit-slider-runnable-track {
  background: none;
}

.fp_range_slider input::-webkit-slider-thumb {
  -webkit-appearance: none;
  box-sizing: border-box;
  width: 18px;
  height: 18px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #4f46e5;
  box-shadow: 0 0 2px #0008;
  cursor: grab;
  pointer-events: auto;
  touch-action: pan-y;
}

.fp_range_slider input::-moz-range-track {
  background: none;
}

.fp_range_slider input::-moz-range-thumb {
  box-sizing: border-box;
  width: 18px;
  height: 18px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #4f46e5;
  box-shadow: 0 0 2px #0008;
  cursor: grab;
  pointer-events: auto;
  touch-action: pan-y;
}

.fp_feature_count {
  font-size: 0.75rem;
  color: gray;
}

.fp_pointer {
  cursor: pointer;
}

.fp_debug {
  font-size: 0.8333rem;
  border: 1px solid black;
  margin: 10px;
  padding: 3px;
}

.fp_clear_search {
  border: 1px solid #ccc;
  border-radius: 3px;
  cursor: pointer;
  padding: 1px 5px;
  font-size: 0.75rem;
  color: #888;
  flex-shrink: 0;
}
`}</style>
    </div>
  )
}

export default GlobalStyles
