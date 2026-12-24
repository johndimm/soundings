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
  margin-right: 6px;
}

.fp_feature_filter input[type='text'] {
  width: 153px;
}

.fp_feature_filter span {
  white-space: nowrap;
  cursor: pointer;
}

.fp_filter_panel {
  padding: 4px;
}

.fp_buttons {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 4px;
}

.fp_clear_button {
  cursor: pointer;
}

.fp_more_link {
  width: 100%;
  text-align: center;
  margin-top: 10px;
  cursor: pointer;
  font-style: italic;
  font-size: 10pt;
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
  border: 1px solid gray;
  cursor: pointer;
  padding: 2px;
  font-size: 10pt;
  margin-left: -5px;
}
`}</style>
    </div>
  )
}

export default GlobalStyles
