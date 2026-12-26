/**
 * CustomSelect (.xcs) & CustomRadioGroup (.xcr) styles —
 * included in EditorFile stylesheets / pageStyles / flutterStyles (Shadow DOM safe).
 */
export const customSelectStyles = `
/* === Custom Select Dropdown (.xcs) === */
.xcs{position:relative;display:block;width:100%;min-width:0;font-size:.82rem;color:inherit;box-sizing:border-box;}
.xcs *,.xcs *::before,.xcs *::after{box-sizing:border-box;}
.xcs-trigger{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;
  background:var(--xcs-bg, rgba(0,0,0,.28));border:1px solid var(--border-color, rgba(255,255,255,.14));
  border-radius:6px;padding:8px 10px;color:var(--primary-text-color, inherit);cursor:pointer;text-align:left;
  font:inherit;line-height:1.25;min-height:36px;transition:border-color .15s,background .15s,box-shadow .15s;}
.xcs-trigger:hover{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.24);}
.xcs-trigger:focus-visible{outline:none;border-color:var(--link-color, #4CAF50);box-shadow:0 0 0 2px rgba(76,175,80,.18);}
.xcs.is-open .xcs-trigger{border-color:var(--link-color, #4CAF50);box-shadow:0 0 0 2px rgba(76,175,80,.16);}
.xcs.is-disabled .xcs-trigger{opacity:.45;cursor:not-allowed;}
.xcs-label{flex:1;min-width:0;display:flex;align-items:center;gap:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.xcs-label.is-placeholder{opacity:.45;}
.xcs-caret{display:inline-flex;align-items:center;justify-content:center;opacity:.65;flex:0 0 auto;transition:transform .16s ease;}
.xcs.is-open .xcs-caret{transform:rotate(180deg);opacity:1;}
.xcs-menu{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:120;
  max-height:220px;overflow:auto;-webkit-overflow-scrolling:touch;
  background:var(--secondary-color, #1e2128);border:1px solid var(--border-color, rgba(255,255,255,.16));border-radius:8px;
  box-shadow:0 10px 28px rgba(0,0,0,.48);padding:4px;}
.xcs.is-dropup .xcs-menu{top:auto;bottom:calc(100% + 4px);}
.xcs-menu[hidden]{display:none !important;}
.xcs-item{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;
  padding:8px 10px;border:0;border-radius:6px;background:transparent;color:var(--primary-text-color, inherit);
  font:inherit;cursor:pointer;transition:background .12s;}
.xcs-item-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.xcs-item:hover,.xcs-item.is-focused,.xcs-item:focus{background:rgba(255,255,255,.09);outline:none;}
.xcs-item.is-active{background:rgba(76,175,80,.18);color:var(--primary-text-color, #fff);font-weight:500;}
.xcs-item.is-disabled{opacity:.4;cursor:not-allowed;}
.xcs-check{display:inline-flex;align-items:center;color:var(--link-color, #4CAF50);flex:0 0 auto;}
.xcs-badge{font-size:.65rem;padding:1px 6px;border-radius:4px;border:1px solid var(--border-color, rgba(255,255,255,.22));
  color:var(--link-color, #4CAF50);white-space:nowrap;flex:0 0 auto;}

/* === Custom Radio Group (.xcr) === */
.xcr{width:100%;box-sizing:border-box;}
.xcr *,.xcr *::before,.xcr *::after{box-sizing:border-box;}
.xcr-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.xcr-list{display:flex;flex-direction:column;gap:6px;}
.xcr-item{width:100%;display:flex;align-items:center;gap:10px;padding:10px 12px;text-align:left;
  background:rgba(0,0,0,.22);border:1px solid var(--border-color, rgba(255,255,255,.12));border-radius:8px;
  color:var(--primary-text-color, inherit);font:inherit;cursor:pointer;
  transition:border-color .15s,background .15s,box-shadow .15s;}
.xcr-list .xcr-item{padding:9px 10px;border-radius:6px;}
.xcr-item:hover{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.24);}
.xcr-item:focus-visible{outline:none;border-color:var(--link-color, #4CAF50);box-shadow:0 0 0 2px rgba(76,175,80,.18);}
.xcr-item.is-checked{background:rgba(76,175,80,.12);border-color:var(--link-color, #4CAF50);}
.xcr-item.is-disabled{opacity:.45;cursor:not-allowed;}
.xcr-ring{width:16px;height:16px;border-radius:50%;border:2px solid rgba(255,255,255,.42);
  display:inline-flex;align-items:center;justify-content:center;flex:0 0 16px;transition:border-color .15s;}
.xcr-item.is-checked .xcr-ring{border-color:var(--link-color, #4CAF50);}
.xcr-dot{width:8px;height:8px;border-radius:50%;background:var(--link-color, #4CAF50);
  transform:scale(0);transition:transform .14s ease;}
.xcr-item.is-checked .xcr-dot{transform:scale(1);}
.xcr-content{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}
.xcr-label{font-weight:600;font-size:.82rem;line-height:1.2;}
.xcr-list .xcr-label{font-weight:500;}
.xcr-desc{font-size:.72rem;opacity:.68;line-height:1.2;}
.xcr-meta{font-size:.72rem;opacity:.6;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;flex:0 0 auto;}

/* === Preserve original flat underline style on New Project / Configure screen === */
.andro-config-page .xcs-trigger{
  background:var(--primary-color, #1e1e1e);
  border:none;
  border-bottom:0.5px solid grey;
  border-radius:0;
  padding:10px 4px;
  min-height:38px;
  font-size:0.98rem;
  box-shadow:none;
}
.andro-config-page .xcs-trigger:hover{
  background:var(--primary-color, #1e1e1e);
  border-bottom-color:var(--primary-text-color, #ccc);
}
.andro-config-page .xcs.is-open .xcs-trigger,
.andro-config-page .xcs-trigger:focus-visible{
  border-bottom-color:var(--popup-active-color, #4CAF50);
  box-shadow:none;
}
.andro-config-page .xcs-menu{
  border-radius:2px;
  background:var(--secondary-color, #252526);
  border:1px solid var(--border-color, rgba(255,255,255,.16));
  box-shadow:0 4px 12px rgba(0,0,0,.35);
}
.andro-config-page .xcs-item{
  border-radius:0;
  padding:10px 12px;
  border-bottom:1px solid rgba(255,255,255,.05);
}
.andro-config-page .xcs-item:last-child{border-bottom:none;}
.andro-config-page .xcs-item.is-active{
  background:var(--popup-active-color, rgba(76,175,80,.22));
  color:#fff;
}
`;

