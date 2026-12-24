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
