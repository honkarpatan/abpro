// Dynamic device frame & smooth preview update transition styles
export const frameStyles = `
.device-frame {
    border: 12px solid #111 !important;
    border-radius: 32px !important;
    transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), height 0.28s cubic-bezier(0.22, 1, 0.36, 1), transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
    flex-shrink: 0 !important;
    flex-grow: 0 !important;
}
.device-frame .hardware-camera {
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
}
.device-frame.landscape {
    border-width: 12px !important;
}
.device-frame.landscape .hardware-camera {
    top: 50%;
    left: 6px;
    transform: translateY(-50%);
}
/* Ensure SVGs inherit text color in Normal Mode */
.device-frame svg {
    fill: currentColor;
}
/* Smooth property transitions during live editing (no harsh blink/flash) */
#preview-root, #preview-root * {
    transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}
@keyframes xhlpViewEnter {
    from { opacity: 0; transform: scale(0.96); }
    to { opacity: 1; transform: scale(1); }
}
.xhlp-view-enter {
    animation: xhlpViewEnter 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
.xhlp-view-exit {
    opacity: 0 !important;
    transform: scale(0.95) !important;
    transition: opacity 0.16s ease, transform 0.16s ease !important;
    pointer-events: none !important;
}
`;
