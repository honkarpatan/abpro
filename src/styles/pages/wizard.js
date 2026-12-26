// Setup wizard styles
export const wizardStyles = `
/* Wizard Container */
.andro-wizard-container {
display: flex;
flex-direction: column;
height: 100%;
background-color: var(--primary-color);
color: var(--primary-text-color);
font-family: sans-serif;
padding: 0;
}

/* Wizard Header */
.andro-wizard-header {
padding: 15px 20px;
background-color: var(--secondary-color);
border-bottom: 1px solid var(--border-color);
font-size: 1.1rem;
font-weight: 600;
color: var(--primary-text-color);
display: flex;
align-items: center;
gap: 10px;
}

/* Wizard Body */
.andro-wizard-body {
flex-grow: 1;
padding: 30px 40px;
display: flex;
flex-direction: column;
align-items: center;
justify-content: center;
text-align: center;
overflow-y: auto;
}

.andro-wizard-title {
font-size: 1.6rem;
color: var(--primary-text-color);
margin-bottom: 15px;
font-weight: bold;
}

.andro-wizard-text {
font-size: 0.95rem;
line-height: 1.5;
max-width: 600px;
margin-bottom: 30px;
color: var(--secondary-text-color);
}

/* Setup List Box */
.andro-setup-list {
width: 100%;
max-width: 500px;
background-color: var(--secondary-color);
border: 1px solid var(--border-color);
border-radius: 6px;
padding: 15px;
text-align: left;
height: auto;
max-height: 300px;
overflow-y: auto;
margin-bottom: 20px;
box-shadow: 0 4px 6px rgba(0,0,0,0.1);
}

/* Setup Item */
.andro-setup-item {
display: flex;
justify-content: space-between;
padding: 6px 5px;
font-size: 0.9rem;
color: var(--primary-text-color);
}

.andro-setup-size {
color: var(--secondary-text-color);
font-size: 0.85rem;
}

/* Separator */
.andro-list-separator {
height: 1px;
background-color: var(--border-color);
margin: 10px 0;
opacity: 0.6;
}

/* Progress Bar Area */
.andro-progress-area {
width: 100%;
max-width: 500px;
text-align: left;
}

.andro-progress-label {
margin-bottom: 5px;
font-size: 0.9rem;
color: var(--primary-text-color);
font-weight: 600;
}

.andro-progress-sub {
font-size: 0.8rem;
color: var(--secondary-text-color);
margin-bottom: 10px;
white-space: nowrap;
overflow: hidden;
text-overflow: ellipsis;
}

/* ✅ Progress Track & Fill Updated */
.andro-progress-track {
width: 100%;
height: 6px;
background-color: var(--border-color);
border-radius: 3px;
overflow: hidden;
margin-bottom: 15px;
}

.andro-progress-fill.andro-progress-indeterminate {
  background: linear-gradient(90deg,
    var(--active-color, #8892bf) 0%,
    #fff 50%,
    var(--active-color, #8892bf) 100%);
  background-size: 200% 100%;
  animation: andro-prog-shine 1.2s linear infinite;
}
@keyframes andro-prog-shine {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
.andro-progress-fill {
height: 100%;
background-color: #2196F3; /* Fixed Blue */
width: 0%;
transition: width 0.3s ease;
}

/* Details Log */
.andro-details-box {
width: 100%;
height: 150px;
background-color: var(--secondary-color);
color: var(--text-color);
font-family: 'Courier New', monospace;
font-size: 0.8rem;
padding: 10px;
overflow-y: auto;
border: 1px solid var(--border-color);
display: none;
margin-top: 10px;
border-radius: 4px;
white-space: pre-wrap;
word-break: break-all;
}

/* Footer Buttons */
.andro-wizard-footer {
padding: 15px 20px;
border-top: 1px solid var(--border-color);
background-color: var(--primary-color);
display: flex;
justify-content: flex-end;
gap: 10px;
}

.andro-wiz-btn {
padding: 8px 18px;
border-radius: 4px;
font-size: 0.9rem;
cursor: pointer;
border: 1px solid transparent;
transition: opacity 0.2s;
}

.btn-secondary {
background: transparent;
color: var(--secondary-text-color);
border: 1px solid var(--border-color);
}
.btn-secondary:hover {
color: var(--primary-text-color);
border-color: var(--primary-text-color);
}

.btn-primary {
background-color: var(--button-background-color, #4a88c7);
color: var(--button-text-color, #ffffff);
font-weight: 600;
}
.btn-primary:hover { opacity: 0.9; }
.btn-disabled { opacity: 0.5; cursor: not-allowed; background-color: var(--border-color); color: var(--secondary-text-color); }
`;
