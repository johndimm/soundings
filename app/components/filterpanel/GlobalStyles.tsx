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
  font-size: 11pt;
  max-height: 1000px;
  overflow: auto;
  clear: both;
}

.fp_feature_filter h3 {
  margin: 6px 0 2px;
  font-size: 11pt;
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
  font-size: 10pt;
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
  font-size: 10pt;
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

.fp_play_button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  margin: 2px 4px 2px 0;
  border: 0;
  border-radius: 9999px;
  background: #4f46e5;
  color: white;
  cursor: pointer;
}

.fp_play_button:hover {
  background: #4338ca;
}

.fp_play_button:disabled {
  display: none;
}

.fp_play_button svg {
  width: 18px;
  height: 18px;
  fill: currentColor;
}

@media (pointer: coarse) {
  .fp_play_button {
    width: 36px;
    height: 36px;
  }
  .fp_play_button svg {
    width: 24px;
    height: 24px;
  }
}

.fp_feature_count {
  font-size: 9pt;
  color: gray;
}

.fp_pointer {
  cursor: pointer;
}

.fp_debug {
  font-size: 10pt;
  border: 1px solid black;
  margin: 10px;
  padding: 3px;
}

.fp_clear_search {
  border: 1px solid #ccc;
  border-radius: 3px;
  cursor: pointer;
  padding: 1px 5px;
  font-size: 9pt;
  color: #888;
  flex-shrink: 0;
}
`}</style>
    </div>
  )
}

export default GlobalStyles
