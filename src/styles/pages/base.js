// Base, create project, template grid, config form, dropdown, footer & result page styles
// 1. Base Styles (Container, Home Screen, Shared Buttons)
export const baseStyles = `
/* Main Container */
.andro-container {
display: flex;
flex-direction: column;
height: 100%;
width: 100%;
background-color: var(--primary-color);
color: var(--primary-text-color);
font-family: sans-serif;
overflow: hidden;
}

.open-file-list li.tile .file, .open-file-list li.tile .aid-builder-icon {
background-size: 13px;
}

/* Center Content Wrapper (For Home Screen) */
.andro-home-content {
display: flex;
flex-direction: column;
align-items: center;
justify-content: center;
min-height: 100%;
padding: 20px;
text-align: center;
}

/* Typography */
.andro-heading {
font-size: 1.8rem;
font-weight: bold;
margin-bottom: 20px;
color: var(--popup-text-color);
letter-spacing: 1px;
}

.andro-title {
font-size: 1.4rem;
font-weight: 600;
margin-bottom: 5px;
color: var(--primary-text-color);
}

.andro-subtitle {
font-size: 0.9rem;
opacity: 0.7;
margin-bottom: 40px;
color: var(--primary-text-color);
}

/* Robot Image */
.andro-logo {
width: 120px;
height: 120px;
margin-bottom: 25px;
object-fit: contain;
filter: drop-shadow(0 4px 6px rgba(0,0,0,0.2));
}

/* Button Group */
.andro-btn-group {
display: flex;
flex-direction: column;
gap: 15px;
width: 100%;
max-width: 300px;
}

/* Shared Buttons */
.andro-btn {
background-color: var(--secondary-color);
color: var(--primary-text-color);
border: 1px solid var(--border-color);
padding: 12px 20px;
border-radius: 1px; /* Client Preference */
font-size: 1rem;
font-weight: 500;
cursor: pointer;
transition: all 0.2s ease;
outline: none;
display: flex;
align-items: center;
justify-content: center;
}

.andro-btn:active {
background-color: var(--button-active-color);
transform: scale(0.98);
border-color: var(--popup-active-color);
}
`;

// 2. Create Project Page (Layout & Header)
export const createPageStyles = `
.andro-create-page {
padding: 20px;
display: flex;
flex-direction: column;
align-items: center;
justify-content: flex-start;
min-height: 100%;
overflow:hidden;
position: relative;
}

.andro-create-title {
font-size: 1.5rem;
color: var(--popup-active-color);
margin-bottom: 20px;
}

.andro-create-header {
display: flex;
flex-direction: column;
justify-content: center;
align-items: center;
padding-bottom: 15px;
}

.back-btn {
margin-top: 20px;
background: transparent;
border: none;
color: var(--primary-text-color);
opacity: 0.6;
text-decoration: underline;
cursor: pointer;
padding: 10px;
}

/* Footer Back Button Positioning */
.back-btn {
margin-top: auto;
margin-bottom: 20px;
position:fixed;
bottom:0;
}
      /* শান্ত অবস্থার জন্য হালকা নড়াচড়ার অ্যানিমেশন */
      @keyframes spyFloat {
        0% { transform: translate(0, 0); }
        50% { transform: translate(5px, 5px); } /* হালকা মুভমেন্ট */
        100% { transform: translate(0, 0); }
      }

      .andro-spy-icon {
        position: absolute;
        top: -10px;      /* ডিফল্ট পজিশন */
        left: -10px;     /* ডিফল্ট পজিশন */
        width: 60px;
        height: auto;
        z-index: 100;
        
        /* শ্যাডো এবং ট্রানজিশন */
        filter: drop-shadow(2px 4px 6px rgba(0,0,0,0.3));
        transition: all 0.3s ease; /* সব প্রপার্টি স্মুথলি চেঞ্জ হবে */
        
        /* ডিফল্ট অবস্থায় ফ্লোটিং অ্যানিমেশন চলবে */
        animation: spyFloat 4s infinite ease-in-out;
        cursor: pointer; /* যাতে বোঝা যায় এটা ক্লিক করা যাবে */
      }
      
      /* যখন আইকন রেগে যাবে (Angry State Class) */
      .andro-spy-icon.angry {
        top: -22px !important;  /* টাচ করলে -22 পজিশন */
        left: -22px !important; /* টাচ করলে -22 পজিশন */
        animation: none; /* রেগে গেলে নড়াচড়া বন্ধ (ফিক্সড লুক) */
        filter: drop-shadow(4px 8px 10px rgba(255, 0, 0, 0.4)); /* লালচে শ্যাডো */
        transform: scale(1.1); /* রাগের চোটে একটু বড় হবে */
      }

`;

// 3. Grid System (Templates)
export const gridStyles = `
.andro-template-grid {
display: grid;
grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
gap: 20px;
width: 100%;
max-width: 800px;
padding: 10px;
margin-bottom: 30px;
overflow: scroll;
}

.andro-template-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: var(--secondary-color);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 15px;
  cursor: pointer;
  transition: transform 0.2s, border-color 0.2s;
  aspect-ratio: 1/1.4;
  height: 130px;
  
  background: none;
  border: none;
}

.andro-template-card:active {
border-color: var(--popup-active-color);
background-color: var(--button-active-color);
transform: scale(0.95);
}

.andro-template-img {
width: 100%;
max-width: 70px;
height: auto;
object-fit: cover;
margin-bottom: 12px;
flex-grow: 1;
}

.andro-template-name {
font-size: 0.85rem;
text-align: center;
color: var(--primary-text-color);
font-weight: 500;
line-height: 1.3;
word-break: break-word;
}
`;

// 4. Configuration Form Styles (Inputs, Labels)
export const configPageStyles = `
.andro-config-page {
padding: 20px;
width: 100%;
max-width: 600px;
margin: 0 auto;
display: flex;
flex-direction: column;
box-sizing: border-box;
}

.andro-form-group {
margin-bottom: 20px;
width: 100%;
}

.andro-label {
display: block;
margin-bottom: 8px;
font-size: 0.85rem;
color: var(--primary-text-color);
font-weight: 600;
opacity: 0.9;
}

.andro-input {
width: 100%;
padding: 12px;
background-color: var(--secondary-color);
border-radius: 1px; /* Client Preference */
color: var(--primary-text-color);
font-size: 1rem;
outline: none;
box-sizing: border-box;
transition: border-color 0.2s;
height: 33px; /* Specific Height */
  border: none;
  background: var(--primary-color);
  border-bottom: 0.5px solid grey;
}

.andro-input:focus {
border-color: var(--popup-active-color);
}

/* Location Input Row */
.andro-input-row {
display: flex;
gap: 10px;
align-items: stretch;
width: 100%;
}

.andro-input-row .andro-input {
flex-grow: 1;
}

.andro-icon-btn {
display: flex;
align-items: center;
justify-content: center;
background-color: var(--secondary-color);
border: 1px solid var(--border-color);
color: var(--primary-text-color);
border-radius: 2px; /* Client Preference */
padding: 0 15px;
cursor: pointer;
min-width: 50px;
transition: background 0.2s;
  border: none;
  background: var(--primary-color);
  border-bottom: 0.5px solid grey;
}

.andro-icon-btn:active {
background-color: var(--button-active-color);
border-color: var(--popup-active-color);
}
`;

// 5. Dropdown Styles (Custom Select)
export const dropdownStyles = `
.custom-select-container {
position: relative;
width: 100%;
user-select: none;
}

.custom-select-trigger {
display: flex;
justify-content: space-between;
align-items: center;
background-color: var(--secondary-color);
border: 1px solid var(--border-color);
padding: 12px;
border-radius: 0; /* Client Preference */
cursor: pointer;
font-size: 1rem;
color: var(--primary-text-color);
height: 9px; /* Specific Height */
  border: none;
  background: var(--primary-color);
  border-bottom: 0.5px solid grey;
}

.custom-select-trigger:active, .custom-select-trigger.active {
border-color: var(--popup-active-color);
}

.custom-select-options {
position: absolute;
top: 105%;
left: 0;
right: 0;
background-color: var(--secondary-color);
border: 1px solid var(--border-color);
border-radius: 2px; /* Client Preference */
z-index: 100;
max-height: 200px;
overflow-y: auto;
display: none;
box-shadow: 0 4px 10px rgba(0,0,0,0.3);
}

.custom-select-options.open {
display: block;
}

.custom-option {
padding: 12px;
cursor: pointer;
transition: background 0.2s;
border-bottom: 1px solid rgba(255,255,255,0.05);
height: 9px; /* Specific Height */
}

.custom-option:last-child { border-bottom: none; }

.custom-option:hover {
background-color: var(--button-active-color);
}

.custom-option.selected {
background-color: var(--popup-active-color);
color: #fff;
}
`;

// 6. Action Bar / Footer Styles
export const footerStyles = `
.andro-action-bar {
display: flex;
justify-content: flex-end;
gap: 12px;
margin-top: 30px;
padding-top: 20px;
border-top: 1px solid var(--border-color);
}

.andro-btn {
padding: 10px 20px;
border-radius: 2px; /* Client Preference */
cursor: pointer;
font-weight: 500;
}

.andro-btn-secondary {
background: transparent;
color: var(--primary-text-color);
border: 1px solid var(--border-color);
}

#btnFinish {
background: rgb(15, 104, 15);
padding: 0px 60px;
color: white;
border: none;

}
`;

// Add this to your styles.js
export const resultPageStyles = `
/* Result Page Container */
.andro-result-page {
display: flex;
flex-direction: column;
align-items: center;
justify-content: center;
height: 100%;
text-align: center;
padding: 20px;
animation: fadeIn 0.5s ease;
}

/* Success/Error Icon */
.andro-result-icon {
margin: 20px 0;
filter: drop-shadow(0 4px 6px rgba(0,0,0,0.1));
}

/* Build Info Card */
.andro-build-info {
background-color: var(--secondary-color);
border: 1px solid var(--border-color);
border-radius: 4px;
padding: 15px;
width: 100%;
max-width: 400px;
margin-bottom: 20px;
text-align: left;
font-family: monospace;
font-size: 0.85rem;
color: var(--primary-text-color);
}

.andro-info-row {
display: flex;
justify-content: space-between;
margin-bottom: 8px;
border-bottom: 1px solid rgba(255,255,255,0.05);
padding-bottom: 4px;
}
.andro-info-row:last-child { border-bottom: none; }

.andro-info-label { opacity: 0.7; }
.andro-info-val { font-weight: 600; color: var(--popup-active-color); }

/* Messages */
.andro-result-msg {
font-size: 1.1rem;
margin-bottom: 10px;
color: var(--primary-text-color);
}

.andro-close-msg {
font-style: italic;
opacity: 0.6;
font-size: 0.9rem;
margin-top: 20px;
}

@keyframes fadeIn {
from { opacity: 0; transform: translateY(10px); }
to { opacity: 1; transform: translateY(0); }
}
`;
