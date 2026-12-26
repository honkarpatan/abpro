/**
 * Theme-aware reusable custom select dropdown (zero native <select>).
 * Supports keyboard navigation, auto drop-up, badges, disabled options,
 * and Shadow DOM safety via styles/customSelectStyles.js.
 */

const openSelectRegistry = new Set();

export class CustomSelect {
  /**
   * @param {object} opts
   * @param {{ value: string, label: string, badge?: string, disabled?: boolean }[]} opts.options
   * @param {string} [opts.value]
   * @param {string} [opts.placeholder]
   * @param {string} [opts.id]
   * @param {string} [opts.name]
   * @param {string} [opts.ariaLabel]
   * @param {(value: string, option: object|null) => void} [opts.onChange]
   * @param {string} [opts.className]
   * @param {boolean} [opts.disabled]
   */
  constructor(opts = {}) {
    this.options = Array.isArray(opts.options) ? opts.options.slice() : [];
    this._value = opts.value != null ? String(opts.value) : (this.options[0] ? String(this.options[0].value) : '');
    this.placeholder = opts.placeholder != null ? opts.placeholder : '—';
    this.onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
    this.disabled = !!opts.disabled;
    this._open = false;
    this._activeIndex = -1;
    this._onDoc = null;

    this.el = document.createElement('div');
    this.el.className = 'xcs' + (opts.className ? ' ' + opts.className : '');
    if (opts.id) this.el.id = String(opts.id);
    if (opts.name) this.el.setAttribute('data-name', String(opts.name));
    this.el.setAttribute('role', 'combobox');
    this.el.setAttribute('aria-haspopup', 'listbox');
    this.el.setAttribute('aria-expanded', 'false');
    if (opts.ariaLabel) this.el.setAttribute('aria-label', String(opts.ariaLabel));

    this.el.innerHTML = `
      <button type="button" class="xcs-trigger" aria-haspopup="listbox">
        <span class="xcs-label"></span>
        <span class="xcs-caret" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M7 10l5 5 5-5z"/></svg>
        </span>
      </button>
      <div class="xcs-menu" role="listbox" hidden></div>
    `;
    this._trigger = this.el.querySelector('.xcs-trigger');
    this._label = this.el.querySelector('.xcs-label');
    this._menu = this.el.querySelector('.xcs-menu');

    // Convenience getter/setter on DOM element too (for drop-in compatibility)
    Object.defineProperty(this.el, 'value', {
      configurable: true,
      get: () => this.getValue(),
      set: (v) => this.setValue(v, false),
    });
    this.el.getValue = () => this.getValue();
    this.el.setValue = (v, fire) => this.setValue(v, fire);

    this._trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.disabled) return;
      this._open ? this.close() : this.open();
    });

    this._trigger.addEventListener('keydown', (e) => this._handleKeydown(e));
    this._menu.addEventListener('keydown', (e) => this._handleKeydown(e));

    this._menu.addEventListener('click', (e) => {
      const item = e.target.closest('.xcs-item');
      if (!item || item.classList.contains('is-disabled')) return;
      e.preventDefault();
      e.stopPropagation();
      const v = item.getAttribute('data-value');
      this.setValue(v, true);
      this.close();
      this._trigger.focus();
    });

    this._renderLabel();
    this._renderMenu();
    this._syncDisabled();
  }

  get value() {
    return this._value;
  }

  set value(v) {
    this.setValue(v, false);
  }

  _handleKeydown(e) {
    if (this.disabled) return;
    const enabled = this.options
      .map((opt, idx) => ({ opt, idx }))
      .filter(({ opt }) => !opt.disabled);

    if (e.key === 'Escape') {
      if (this._open) {
        e.preventDefault();
        this.close();
        this._trigger.focus();
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      if (!this._open) {
        e.preventDefault();
        this.open();
      } else if (this._activeIndex >= 0 && this.options[this._activeIndex] && !this.options[this._activeIndex].disabled) {
        e.preventDefault();
        this.setValue(this.options[this._activeIndex].value, true);
        this.close();
        this._trigger.focus();
      }
      return;
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this._open) {
        this.open();
        return;
      }
      if (!enabled.length) return;
      const curPos = enabled.findIndex((x) => x.idx === this._activeIndex);
      const nextPos = e.key === 'ArrowDown'
        ? (curPos + 1) % enabled.length
        : (curPos <= 0 ? enabled.length - 1 : curPos - 1);
      this._activeIndex = enabled[nextPos].idx;
      this._highlightActive();
      return;
    }

    if (e.key === 'Home' && this._open && enabled.length) {
      e.preventDefault();
      this._activeIndex = enabled[0].idx;
      this._highlightActive();
    } else if (e.key === 'End' && this._open && enabled.length) {
      e.preventDefault();
      this._activeIndex = enabled[enabled.length - 1].idx;
      this._highlightActive();
    }
  }

  _highlightActive() {
    const items = this._menu.querySelectorAll('.xcs-item');
    items.forEach((item, idx) => {
      const focused = idx === this._activeIndex;
      item.classList.toggle('is-focused', focused);
      if (focused && typeof item.scrollIntoView === 'function') {
        item.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  open() {
    if (this.disabled) return;
    // Close any other open CustomSelect instance
    for (const other of openSelectRegistry) {
      if (other !== this) other.close();
    }
    openSelectRegistry.add(this);

    this._open = true;
    this.el.classList.add('is-open');
    this.el.setAttribute('aria-expanded', 'true');
    this._menu.hidden = false;

    // Auto drop-up when near the bottom edge of the viewport
    try {
      const rect = this._trigger.getBoundingClientRect();
      const spaceBelow = (window.innerHeight || 640) - rect.bottom;
      const shouldDropUp = spaceBelow < 180 && rect.top > spaceBelow;
      this.el.classList.toggle('is-dropup', shouldDropUp);
    } catch (_) {
      this.el.classList.remove('is-dropup');
    }

    this._activeIndex = this.options.findIndex((o) => String(o.value) === this._value && !o.disabled);
    this._highlightActive();

    const rootTarget = this.el.getRootNode ? this.el.getRootNode() : document;
    this._onDoc = (e) => {
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      if (!path.includes(this.el) && !this.el.contains(e.target)) {
        this.close();
      }
    };
    this._docRoot = rootTarget && rootTarget !== document ? rootTarget : null;
    setTimeout(() => {
      document.addEventListener('click', this._onDoc, true);
      if (this._docRoot) this._docRoot.addEventListener('click', this._onDoc, true);
    }, 0);
  }

  close() {
    openSelectRegistry.delete(this);
    this._open = false;
    this._activeIndex = -1;
    this.el.classList.remove('is-open', 'is-dropup');
    this.el.setAttribute('aria-expanded', 'false');
    this._menu.hidden = true;
    if (this._onDoc) {
      document.removeEventListener('click', this._onDoc, true);
      if (this._docRoot) {
        this._docRoot.removeEventListener('click', this._onDoc, true);
        this._docRoot = null;
      }
      this._onDoc = null;
    }
  }

  setOptions(options) {
    this.options = Array.isArray(options) ? options.slice() : [];
    this._renderMenu();
    this._renderLabel();
  }

  setValue(value, fire) {
    this._value = value != null ? String(value) : '';
    this._renderLabel();
    this._renderMenu();
    if (fire) {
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
    this._syncDisabled();
    if (this.disabled) this.close();
  }

  destroy() {
    this.close();
    this.el.remove();
  }

  _syncDisabled() {
    this.el.classList.toggle('is-disabled', this.disabled);
    this._trigger.disabled = this.disabled;
  }

  _renderLabel() {
    const opt = this.options.find((o) => String(o.value) === this._value);
    this._label.innerHTML = '';
    if (opt) {
      const text = document.createElement('span');
      text.textContent = opt.label != null ? opt.label : opt.value;
      this._label.appendChild(text);
      if (opt.badge) {
        const b = document.createElement('span');
        b.className = 'xcs-badge';
        b.textContent = opt.badge;
        this._label.appendChild(b);
      }
      this._label.classList.remove('is-placeholder');
    } else if (this._value) {
      this._label.textContent = this._value;
      this._label.classList.remove('is-placeholder');
    } else {
      this._label.textContent = this.placeholder;
      this._label.classList.add('is-placeholder');
    }
  }

  _renderMenu() {
    this._menu.innerHTML = '';
    for (const o of this.options) {
      const v = String(o.value);
      const isActive = v === this._value;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'xcs-item' + (isActive ? ' is-active' : '') + (o.disabled ? ' is-disabled' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('data-value', v);
      if (isActive) btn.setAttribute('aria-selected', 'true');

      const labelSpan = document.createElement('span');
      labelSpan.className = 'xcs-item-label';
      labelSpan.textContent = o.label != null && o.label !== '' ? o.label : '—';
      btn.appendChild(labelSpan);

      if (o.badge) {
        const badgeSpan = document.createElement('span');
        badgeSpan.className = 'xcs-badge';
        badgeSpan.textContent = o.badge;
        btn.appendChild(badgeSpan);
      }

      if (isActive) {
        const check = document.createElement('span');
        check.className = 'xcs-check';
        check.setAttribute('aria-hidden', 'true');
        check.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>';
        btn.appendChild(check);
      }

      this._menu.appendChild(btn);
    }
  }
}

export default CustomSelect;
