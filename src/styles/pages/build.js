// Build page, config, clone bar & gradle signing/properties UI styles
export const configStyles = `
/* Config Page Container */
.andro-config-container {
display: flex;
flex-direction: column;
height: 100%;
background-color: var(--primary-color);
color: var(--primary-text-color);
padding: 20px;
align-items: center;
overflow-x: hidden;
overflow-y: auto;

}

.config-logo {
width: 80px;
margin-bottom: 15px;
opacity: 0.9;
}

.config-title {
font-size: 1.4rem;
margin-bottom: 30px;
font-weight: 600;
color: var(--primary-text-color);
}

/* Settings Card */
.config-card {
background-color: transparent;
border: 1px solid var(--border-color);
border-radius: 0;
width: 100%;
max-width: 500px;
padding: 20px;
margin-bottom: 20px;
}

.config-group {
margin-bottom: 20px;
}

.config-label {
display: block;
margin-bottom: 10px;
font-size: 0.9rem;
font-weight: 600;
color: var(--popup-text-color);
border-bottom: 1px solid rgba(255,255,255,0.05);
padding-bottom: 5px;
margin-top: 10px;
}

/* Radio Buttons Grid */
.radio-grid {
display: grid;
grid-template-columns: 1fr 1fr;
gap: 10px;
}

.aid-radio-build{
  display:flex;
  align-items:center;
  gap:6px;
}

.radio-item {
display: flex;
align-items: center;
gap: 10px;
background: rgba(0,0,0,0.2);
padding: 0 10px;
border-radius: 4px;
cursor: pointer;
border: 1px solid transparent;
transition: all 0.2s;
}

.radio-item:hover {
background: rgba(255,255,255,0.05);
}

.radio-item input[type="radio"] {
accent-color: #4CAF50;
transform: scale(1.2);
}

/* Inputs */
.config-input {
width: 100%;
padding: 10px;
background: rgba(0,0,0,0.2);
border: 1px solid var(--border-color);
color: #fff;
border-radius: 4px;
margin-top: 5px;
}

/* Action Buttons */
.config-actions {
display: flex;
gap: 15px;
width: 100%;
max-width: 500px;
margin-top: 10px;
}

.btn-build-start {
background-color: #4CAF50;
color: white;
border: none;
padding: 12px;
flex-grow: 2;
border-radius: 2px;
font-weight: bold;
font-size: 1rem;
cursor: pointer;
box-shadow: 0 4px 6px rgba(0,0,0,0.2);
font-family: "Bitcount Single", system-ui;
  font-optical-sizing: auto;
  font-weight: 500;
  font-style: normal;
  font-variation-settings:
    "slnt" 0,
    "CRSV" 0.5,
    "ELSH" 0,
    "ELXP" 0;
}

.btn-build-cancel {
background-color: transparent;
border: 1px solid var(--border-color);
color: #bbb;
padding: 12px;
flex-grow: 1;
border-radius: 2px;
cursor: pointer;
}
`;

export const cloneStyles = `
/* Clone Bar Overlay */
.andro-clone-overlay {
position: absolute;
top: 0;
left: 0;
width: 100%;
height: 100%;
background: rgba(0,0,0,0.5);
display: flex;
justify-content: center;
align-items: flex-start;
padding-top: 80px;
z-index: 999;
animation: fadeIn 0.2s;
}

.andro-clone-box {
background-color: var(--secondary-color);
border: 1px solid var(--border-color);
border-radius: 50px; /* Fully rounded/Thin look */
padding: 5px 10px;
display: flex;
align-items: center;
gap: 10px;
width: 90%;
max-width: 500px;
box-shadow: 0 10px 25px rgba(0,0,0,0.3);
}

.andro-clone-input {
flex-grow: 1;
background: transparent;
border: none;
color: var(--primary-text-color);
font-size: 0.9rem;
padding: 8px 10px;
outline: none;
}

.andro-clone-btn {
background-color: #4CAF50;
color: white;
border: none;
border-radius: 20px;
padding: 8px 20px;
font-size: 0.85rem;
font-weight: 600;
cursor: pointer;
display: flex;
align-items: center;
gap: 8px;
transition: all 0.2s;
}

.andro-clone-btn:active { transform: scale(0.95); }
.andro-clone-btn:disabled { background-color: #555; opacity: 0.7; cursor: wait; }

.andro-clone-close {
background: transparent;
border: none;
color: #F44336;
font-size: 1.2rem;
cursor: pointer;
padding: 0 8px;
display: flex;
align-items: center;
}

/* Loading Circle (CSS Only) */
.clone-loader {
width: 14px;
height: 14px;
border: 2px solid #ffffff;
border-bottom-color: transparent;
border-radius: 50%;
display: inline-block;
animation: spin 1s linear infinite;
display: none; /* Hidden by default */
}

@keyframes spin {
0% { transform: rotate(0deg); }
100% { transform: rotate(360deg); }
}

/* Icon Style */
.andro-clone-icon {
width: 24px;
height: 24px;
margin-left: 8px;
display: flex;
align-items: center;
justify-content: center;
cursor: pointer;
opacity: 0.7;
transition: opacity 0.2s;
}

.andro-clone-icon:hover {
opacity: 1;
}

.andro-clone-icon:active {
transform: scale(0.9);
}

.andro-clone-icon svg {
width: 100%;
height: 100%;
fill: var(--primary-text-color); /* Dynamic Color */
}
`;

export const buildUIStyles = `
.signing-section { 
  display: none; 
  background: rgba(0,0,0,0.2); 
  padding: 10px; 
  border-radius: 1px; 
  margin-top: 10px; 
}
.input-group {
  margin-bottom: 8px;
}
.input-group label { 
  display: block; 
  font-size: 0.8rem; 
  margin-bottom: 4px; 
  color: #ccc;
}
.input-group input { 
  width: 100%; padding: 8px; 
  background: var(--primary-color); 
  color: var(--primary-text-color);   
  height: 33px;
  border-radius: 1px;
    border: none;
  background: var(--primary-color);
  border-bottom: 0.5px solid grey;
}
.btn-create-ks { 
  background: transparent; 
  color: var(--secondary-text-color); 
  border: none; 
  font-size: 0.8rem; 
  margin-top: 5px; 
  cursor: pointer; 
  padding: 0 4px;
    border: none;
  border-bottom: 0.5px solid grey;
}
#btn-create-ks {
  padding: 5px 10px; 
  border: 1px solid #444; 
}







        .gradle-card {
            background: none;
            padding: 10px;
            border-radius: 4px;
            margin-bottom: 20px;
            border: 1px solid #333;
            font-family: 'Consolas', 'Monaco', monospace;
            position: relative; /* For suggestion positioning */
            width:95%;
            max-width:400px;
        }
        .prop-row {
            display: flex;
            align-items: center;
            margin-bottom: 4px;
            background: #252526;
            padding: 4px 8px;
            border-radius: 2px;
            position: relative;
            height: 10px;
            padding: 2px 0;
        }
        .prop-row.comment {
            border-left: 3px solid #6a9955;
            background: transparent;
            padding-left: 0;
        }
        .prop-key {
            color: #9cdcfe;
            background: transparent;
            border: none;
            width: 45%;
            font-family: inherit;
            font-size: 0.85rem;
            outline: none;
            padding: 2px;
        }
        .prop-equals { color: #d4d4d4; margin: 0 5px; }
        .prop-value {
            color: #ce9178;
            background: transparent;
            border: none;
            flex: 1;
            font-family: inherit;
            font-size: 0.85rem;
            outline: none;
            border-bottom: 1px dashed #444;
            padding: 2px;
        }
        .prop-comment-text {
            color: #6a9955;
            width: 100%;
            background: transparent;
            border: none;
            font-style: italic;
            font-size: 0.85rem;
        }
        .btn-prop-del {
            background: none;
            border: none;
            cursor: pointer;
            padding: 4px;
            opacity: 0.6;
            display: flex;
            align-items: center;
        }
        .btn-prop-del:hover { opacity: 1; color: #f44336; }
        .btn-prop-del svg { width: 14px; height: 14px; fill: currentColor; }

        /* Add Button Row */
        .add-row {
            display: flex;
            justify-content: flex-end;
            margin-top: 5px;
        }
        .btn-add-prop {
            background: transparent;
            color: #4caf50;
            border: 1px solid #4caf50;
            width: 24px; 
            height: 24px;
            border-radius: 50%;
            font-size: 16px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s;
            margin-top:20px;
        }
        .btn-add-prop:hover {
            background: #4caf50;
            color: white;
        }

        /* Suggestion Box (DevTools Style) */
        .suggestion-box {
            position: absolute;
            background: #1e1e1e;
            border: 1px solid #454545;
            z-index: 1000;
            max-height: 150px;
            overflow-y: auto;
            width: 250px;
            box-shadow: 0 4px 10px rgba(0,0,0,0.5);
            font-family: 'Consolas', monospace;
            font-size: 0.8rem;
            display: none;
        }
        .suggestion-item {
            padding: 6px 10px;
            cursor: pointer;
            display: flex;
            justify-content: space-between;
            color: #ccc;
            border-bottom: 1px solid #2a2a2a;
        }
        .suggestion-item:last-child { border-bottom: none; }
        .suggestion-item:hover, .suggestion-item.active {
            background: #094771;
            color: white;
        }
        .sugg-main { font-weight: bold; color: #9cdcfe; }
        .sugg-desc { opacity: 0.6; font-size: 0.7rem; font-style: italic; margin-left: 10px; }
        
        .section-header {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 10px; margin-top: 20px;
              gap: 94px;
        }
        .btn-prop {
            border: none;
            padding: 3px 12px; border-radius: 2px; font-size: 0.8rem; cursor: pointer;color:rgb(54,154,212); 
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
        }
        
        
        #btn-save-gradle {
        background: #0d6910; 
        }
        #btn-reset-gradle {
            background: #444; 
        }
        #btn-reset-gradle:hover { background: #666; }
        
        #btn-tool-icon{
          background: rgb(155,113,0);
        }
        #btn-tool-store{
          background:rgb(0, 78, 172);
        }
        
        .header-actions{
          display: flex;
          gap: 25px;
          align-items:ceneter;
        }
  
`

export const buildStyles = `
/* Full Page Container */
.andro-build-page {
display: flex;
flex-direction: column;
height: 100%;
width: 100%;
background-color: var(--primary-color);
color: var(--primary-text-color);
font-family: sans-serif;
overflow: hidden;
}

/* Header (Name & Download Button) */
.andro-build-header-sec {
padding: 10px 15px;
background-color: var(--secondary-color);
border-bottom: 1px solid var(--border-color);
display: flex;
justify-content: space-between;
align-items: center;
height: 20px;
}

.build-app-name {
font-weight: bold;
font-size: 1rem;
color: var(--primary-text-color);
display: flex;
align-items: center;
gap: 8px;
}

.thin-download-btn {
background-color: rgb(19,99,22);
color: white;
border: none;
padding: 6px 15px;
border-radius: 1px;
font-size: 0.8rem;
cursor: pointer;
display: none; /* Hidden initially */
text-transform: uppercase;
letter-spacing: 0.5px;
box-shadow: 0 2px 5px rgba(0,0,0,0.2);
}
.thin-download-btn:hover { background-color: #43a047; }
.thin-download-btn:active { transform: scale(0.95); }

/* Main Body (Centered) */
.andro-build-body {
flex-grow: 1;
display: flex;
flex-direction: column;
align-items: center;
justify-content: flex-start;
padding: 20px;
text-align: center;
overflow-y:scroll;
overflow-x: hidden;
}

.build-logo-large {
  width: 180px;
  margin: 0;
  filter: drop-shadow(0 4px 6px rgba(0,0,0,0.2));
  opacity: 0.9;
  object-fit: cover;
  object-position: 0px -37px;
  height: 53px;
}

.build-logo-gif {
  width: 50px;
  margin-bottom: 20px;
  filter: drop-shadow(0 4px 6px rgba(0,0,0,0.2));
  opacity: 0.9;
}

.build-main-status {
font-size: 1.4rem;
font-weight: 300;
margin-bottom: 10px;
color: var(--primary-text-color);
}

/* Progress Area */
.build-progress-wrapper {
width: 100%;
max-width: 450px;
margin-top: 20px;
text-align: left;
}

.build-sub-status {
font-size: 0.85rem;
color: #999;
margin-bottom: 8px;
white-space: nowrap;
overflow: hidden;
text-overflow: ellipsis;
font-family: monospace;
min-height: 1.2em;
}

.andro-build-track {
height: 6px;
width: 100%;
background-color: rgba(255,255,255,0.1);
border-radius: 3px;
overflow: hidden;
}

.andro-build-bar {
height: 100%;
width: 0%;
background-color: #fff;
transition: width 0.3s ease, background-color 0.5s ease;
position: relative;
overflow: hidden;
}
/* Chrome/Windows-style indeterminate shine while building */
.andro-build-bar.is-active::after {
content: '';
position: absolute;
top: 0; left: 0; bottom: 0;
width: 45%;
background: linear-gradient(
  90deg,
  transparent 0%,
  rgba(255,255,255,0.15) 35%,
  rgba(255,255,255,0.55) 50%,
  rgba(255,255,255,0.15) 65%,
  transparent 100%
);
animation: andro-build-shine 1.35s ease-in-out infinite;
pointer-events: none;
}
@keyframes andro-build-shine {
0% { transform: translateX(-120%); }
100% { transform: translateX(280%); }
}

/* Details Button */
.btn-show-details {
background: transparent;
border: 1px solid var(--border-color);
color: #bbb;
padding: 5px 12px;
font-size: 0.75rem;
border-radius: 15px;
margin-top: 15px;
cursor: pointer;
transition: all 0.2s;
}
.btn-show-details:hover { background-color: rgba(255,255,255,0.05); }

#btn-stop:hover {
background-color: rgba(244, 67, 54, 0.1);
}

/* Log Box - Ensure New Lines */
.build-details-box {
width: 100%;
max-width: 500px;
max-height: 330px;
min-height: 200px;
height: 330px;
background-color: #1e1e1e;
color: #a9b7c6;
font-family: 'Courier New', monospace;
font-size: 0.8rem;
padding: 10px;
overflow-y: auto;
border: 1px solid #333;
border-radius: 4px;
margin-top: 15px;
display: none;
text-align: left;
white-space: pre-wrap; /* ✅ This fixes the new line issue */
word-break: break-all;
user-select:text;
}

/* Footer Info */
.build-path-info {
margin-top: auto; /* Push to bottom */
padding: 15px;
font-size: 0.8rem;
color: #888;
font-style: italic;
border-top: 1px solid rgba(255,255,255,0.05);
width: 100%;
text-align: center;
background-color: rgba(0,0,0,0.1);
display: flex;
flex-direction: row;
align-items: center;
gap: 10px;
}
.after-build-informmation{
color: rgb(52, 141, 193);
font-size: 11px;
font-style: italic;
margin-top: 12px;
}
`;
