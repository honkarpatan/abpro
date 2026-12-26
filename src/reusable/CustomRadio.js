/**
 * Theme-aware reusable custom radio group (zero native <input type="radio">).
 * Supports 'card' (2-column grid with title + description) and 'row' (vertical list)
 * layouts, keyboard navigation, and Shadow DOM safety via styles/customSelectStyles.js.
 */

export class CustomRadioGroup {
  /**
   * @param {object} opts
   * @param {{ value: string, label: string, description?: string, meta?: string, disabled?: boolean }[]} opts.options
   * @param {string} [opts.value]
   * @param {string} [opts.name]
   * @param {string} [opts.id]
   * @param {'card'|'row'} [opts.variant='card']
   * @param {string} [opts.ariaLabel]
   * @param {(value: string, option: object|null) => void} [opts.onChange]
   * @param {string} [opts.className]
   * @param {boolean} [opts.disabled]
   */
  constructor(opts = {}) {
    this.options = Array.isArray(opts.options) ? opts.options.slice() : [];
    this._value = opts.value != null
      ? String(opts.value)
      : (this.options[0] ? String(this.options[0].value) : '');
    this.name = opts.name ? String(opts.name) : '';
    this.variant = opts.variant === 'row' ? 'row' : 'card';
    this.onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
    this.disabled = !!opts.disabled;

    this.el = document.createElement('div');
    const variantCls = this.variant === 'row' ? 'xcr-list' : 'xcr-grid';
    this.el.className = `xcr ${variantCls}` + (opts.className ? ` ${opts.className}` : '');
    if (opts.id) this.el.id = String(opts.id);
    if (this.name) this.el.setAttribute('data-name', this.name);
    this.el.setAttribute('role', 'radiogroup');
    if (opts.ariaLabel) this.el.setAttribute('aria-label', String(opts.ariaLabel));

    Object.defineProperty(this.el, 'value', {
      configurable: true,
      get: () => this.getValue(),
      set: (v) => this.setValue(v, false),
    });
    this.el.getValue = () => this.getValue();
    this.el.setValue = (v, fire) => this.setValue(v, fire);

    this.el.addEventListener('click', (e) => {
      const btn = e.target.closest('.xcr-item');
      if (!btn || this.disabled || btn.classList.contains('is-disabled')) return;
      e.preventDefault();
      this.setValue(btn.getAttribute('data-value'), true);
    });

    this.el.addEventListener('keydown', (e) => this._handleKeydown(e));

    this._render();
  }

  get value() {
    return this._value;
  }

  set value(v) {
    this.setValue(v, false);
  }

  _handleKeydown(e) {
    if (this.disabled) return;
    const isNext = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const isPrev = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!isNext && !isPrev && e.key !== 'Home' && e.key !== 'End') return;

    const enabled = this.options
      .map((opt, idx) => ({ opt, idx }))
      .filter(({ opt }) => !opt.disabled);
    if (!enabled.length) return;

    e.preventDefault();
    const curPos = enabled.findIndex(({ opt }) => String(opt.value) === this._value);
    let targetPos = 0;
    if (e.key === 'Home') targetPos = 0;
    else if (e.key === 'End') targetPos = enabled.length - 1;
    else if (isNext) targetPos = (curPos + 1) % enabled.length;
    else targetPos = curPos <= 0 ? enabled.length - 1 : curPos - 1;

    const nextOpt = enabled[targetPos].opt;
    this.setValue(nextOpt.value, true);
    const btn = this.el.querySelector(`.xcr-item[data-value="${CSS.escape ? CSS.escape(String(nextOpt.value)) : String(nextOpt.value)}"]`);
    if (btn && typeof btn.focus === 'function') btn.focus();
  }

  setOptions(options) {
    this.options = Array.isArray(options) ? options.slice() : [];
    this._render();
  }

  setValue(value, fire) {
    const nextVal = value != null ? String(value) : '';
    const changed = nextVal !== this._value;
    this._value = nextVal;
    this._syncChecked();
    if (fire && changed) {
      const opt = this.options.find((o) => String(o.value) === this._value) || null;
      if (this.onChange) this.onChange(this._value, opt);
      try {
        this.el.dispatchEvent(new CustomEvent('change', { detail: { value: this._value, option: opt }, bubbles: true }));
      } catch (_) {}
    }
  }

  getValue() {
    return this._value;
  }

  setDisabled(disabled) {
    this.disabled = !!disabled;
    this._render();
  }

  destroy() {
    this.el.remove();
  }

  _syncChecked() {
    const items = this.el.querySelectorAll('.xcr-item');
    items.forEach((btn) => {
      const selected = btn.getAttribute('data-value') === this._value;
      btn.classList.toggle('is-checked', selected);
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });
  }

  _render() {
    this.el.innerHTML = '';
    const hasSelected = this.options.some((o) => String(o.value) === this._value);

    this.options.forEach((opt, index) => {
      const val = String(opt.value);
      const selected = val === this._value;
      const isDisabled = this.disabled || !!opt.disabled;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'xcr-item' + (selected ? ' is-checked' : '') + (isDisabled ? ' is-disabled' : '');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('data-value', val);
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected || (!hasSelected && index === 0) ? '0' : '-1');
      if (isDisabled) btn.disabled = true;

      const ring = document.createElement('span');
      ring.className = 'xcr-ring';
      ring.setAttribute('aria-hidden', 'true');
      const dot = document.createElement('span');
      dot.className = 'xcr-dot';
      ring.appendChild(dot);

      const content = document.createElement('span');
      content.className = 'xcr-content';

      const labelEl = document.createElement('span');
      labelEl.className = 'xcr-label';
      labelEl.textContent = opt.label != null ? opt.label : val;
      content.appendChild(labelEl);

      if (opt.description) {
        const descEl = document.createElement('span');
        descEl.className = 'xcr-desc';
        descEl.textContent = opt.description;
        content.appendChild(descEl);
      }

      btn.appendChild(ring);
      btn.appendChild(content);

      if (opt.meta) {
        const metaEl = document.createElement('span');
        metaEl.className = 'xcr-meta';
        metaEl.textContent = opt.meta;
        btn.appendChild(metaEl);
      }

      this.el.appendChild(btn);
    });
  }
}

export default CustomRadioGroup;
