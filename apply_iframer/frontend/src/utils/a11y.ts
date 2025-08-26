/**
 * Accessibility utilities for WCAG 2.1 AAA compliance
 * Covers keyboard navigation, screen reader support, focus management, and ARIA attributes
 */

// Focus management utilities
export class FocusManager {
  private static focusHistory: HTMLElement[] = [];
  private static trapStack: HTMLElement[] = [];

  /**
   * Store current focus and move to a new element
   */
  static storeFocus(): void {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement && activeElement !== document.body) {
      this.focusHistory.push(activeElement);
    }
  }

  /**
   * Restore previously stored focus
   */
  static restoreFocus(): void {
    const previousFocus = this.focusHistory.pop();
    if (previousFocus && previousFocus.focus) {
      previousFocus.focus();
    }
  }

  /**
   * Move focus to first focusable element in container
   */
  static focusFirst(container: HTMLElement): boolean {
    const focusable = this.getFocusableElements(container);
    if (focusable.length > 0) {
      focusable[0].focus();
      return true;
    }
    return false;
  }

  /**
   * Move focus to last focusable element in container
   */
  static focusLast(container: HTMLElement): boolean {
    const focusable = this.getFocusableElements(container);
    if (focusable.length > 0) {
      focusable[focusable.length - 1].focus();
      return true;
    }
    return false;
  }

  /**
   * Get all focusable elements within a container
   */
  static getFocusableElements(container: HTMLElement): HTMLElement[] {
    const focusableSelectors = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]',
    ].join(', ');

    return Array.from(container.querySelectorAll(focusableSelectors))
      .filter((element): element is HTMLElement => {
        const el = element as HTMLElement;
        return (
          el.offsetParent !== null && // Not hidden
          !el.hasAttribute('hidden') &&
          el.getAttribute('aria-hidden') !== 'true' &&
          window.getComputedStyle(el).visibility !== 'hidden'
        );
      })
      .sort((a, b) => {
        const aTabIndex = parseInt(a.getAttribute('tabindex') || '0', 10);
        const bTabIndex = parseInt(b.getAttribute('tabindex') || '0', 10);
        
        if (aTabIndex !== bTabIndex) {
          return aTabIndex - bTabIndex;
        }
        
        // Use DOM order for elements with same tabindex
        return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      });
  }

  /**
   * Trap focus within a container (for modals, dropdowns)
   */
  static trapFocus(container: HTMLElement): () => void {
    this.trapStack.push(container);
    
    const focusableElements = this.getFocusableElements(container);
    if (focusableElements.length === 0) return () => {};

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      
      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    };

    container.addEventListener('keydown', handleKeyDown);
    
    // Move focus to first element
    firstElement.focus();

    // Return cleanup function
    return () => {
      container.removeEventListener('keydown', handleKeyDown);
      this.trapStack.pop();
    };
  }
}

// ARIA utilities
export class AriaManager {
  /**
   * Create unique ID for ARIA attributes
   */
  static generateId(prefix = 'aria'): string {
    return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Link form control to its description
   */
  static linkDescription(control: HTMLElement, description: HTMLElement): void {
    const descId = description.id || this.generateId('desc');
    description.id = descId;
    
    const existingDescribedBy = control.getAttribute('aria-describedby') || '';
    const describedByIds = existingDescribedBy.split(' ').filter(id => id);
    
    if (!describedByIds.includes(descId)) {
      describedByIds.push(descId);
      control.setAttribute('aria-describedby', describedByIds.join(' '));
    }
  }

  /**
   * Link form control to its label
   */
  static linkLabel(control: HTMLElement, label: HTMLElement): void {
    const labelId = label.id || this.generateId('label');
    label.id = labelId;
    control.setAttribute('aria-labelledby', labelId);
  }

  /**
   * Set up live region for announcements
   */
  static createLiveRegion(
    politeness: 'polite' | 'assertive' = 'polite',
    atomic = true
  ): HTMLElement {
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', politeness);
    liveRegion.setAttribute('aria-atomic', atomic.toString());
    liveRegion.setAttribute('aria-relevant', 'additions text');
    liveRegion.className = 'sr-only';
    
    // Hidden but accessible to screen readers
    Object.assign(liveRegion.style, {
      position: 'absolute',
      left: '-10000px',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
    });
    
    document.body.appendChild(liveRegion);
    return liveRegion;
  }

  /**
   * Announce message to screen readers
   */
  static announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    const existingRegion = document.querySelector(`[aria-live="${priority}"]`) as HTMLElement;
    const liveRegion = existingRegion || this.createLiveRegion(priority);
    
    // Clear and set new message
    liveRegion.textContent = '';
    setTimeout(() => {
      liveRegion.textContent = message;
    }, 100);
  }
}

// Keyboard navigation utilities
export class KeyboardNavigation {
  /**
   * Standard keyboard event handlers
   */
  static handleArrowNavigation(
    e: KeyboardEvent,
    elements: HTMLElement[],
    currentIndex: number,
    options: {
      vertical?: boolean;
      horizontal?: boolean;
      loop?: boolean;
    } = {}
  ): number {
    const { vertical = true, horizontal = false, loop = true } = options;
    
    let newIndex = currentIndex;
    
    switch (e.key) {
      case 'ArrowDown':
        if (vertical) {
          e.preventDefault();
          newIndex = currentIndex + 1;
        }
        break;
      case 'ArrowUp':
        if (vertical) {
          e.preventDefault();
          newIndex = currentIndex - 1;
        }
        break;
      case 'ArrowRight':
        if (horizontal) {
          e.preventDefault();
          newIndex = currentIndex + 1;
        }
        break;
      case 'ArrowLeft':
        if (horizontal) {
          e.preventDefault();
          newIndex = currentIndex - 1;
        }
        break;
      case 'Home':
        e.preventDefault();
        newIndex = 0;
        break;
      case 'End':
        e.preventDefault();
        newIndex = elements.length - 1;
        break;
    }
    
    // Handle looping
    if (loop) {
      if (newIndex < 0) newIndex = elements.length - 1;
      if (newIndex >= elements.length) newIndex = 0;
    } else {
      newIndex = Math.max(0, Math.min(elements.length - 1, newIndex));
    }
    
    if (newIndex !== currentIndex && elements[newIndex]) {
      elements[newIndex].focus();
    }
    
    return newIndex;
  }

  /**
   * Handle escape key for closing modals/dropdowns
   */
  static handleEscape(e: KeyboardEvent, callback: () => void): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      callback();
    }
  }

  /**
   * Handle Enter/Space for button-like elements
   */
  static handleActivation(
    e: KeyboardEvent,
    callback: () => void,
    keys: string[] = ['Enter', ' ']
  ): void {
    if (keys.includes(e.key)) {
      e.preventDefault();
      callback();
    }
  }
}

// Color contrast utilities (WCAG AAA compliance)
export class ColorContrast {
  /**
   * Calculate luminance of a color
   */
  static getLuminance(hex: string): number {
    const rgb = this.hexToRgb(hex);
    if (!rgb) return 0;
    
    const { r, g, b } = rgb;
    
    // Convert to relative luminance
    const rsRGB = r / 255;
    const gsRGB = g / 255;
    const bsRGB = b / 255;
    
    const rLinear = rsRGB <= 0.03928 ? rsRGB / 12.92 : Math.pow((rsRGB + 0.055) / 1.055, 2.4);
    const gLinear = gsRGB <= 0.03928 ? gsRGB / 12.92 : Math.pow((gsRGB + 0.055) / 1.055, 2.4);
    const bLinear = bsRGB <= 0.03928 ? bsRGB / 12.92 : Math.pow((bsRGB + 0.055) / 1.055, 2.4);
    
    return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear;
  }

  /**
   * Calculate contrast ratio between two colors
   */
  static getContrastRatio(color1: string, color2: string): number {
    const lum1 = this.getLuminance(color1);
    const lum2 = this.getLuminance(color2);
    
    const brightest = Math.max(lum1, lum2);
    const darkest = Math.min(lum1, lum2);
    
    return (brightest + 0.05) / (darkest + 0.05);
  }

  /**
   * Check if color combination meets WCAG standards
   */
  static meetsWCAG(
    foreground: string,
    background: string,
    level: 'AA' | 'AAA' = 'AAA',
    size: 'normal' | 'large' = 'normal'
  ): boolean {
    const ratio = this.getContrastRatio(foreground, background);
    
    const thresholds = {
      'AA': { normal: 4.5, large: 3 },
      'AAA': { normal: 7, large: 4.5 }
    };
    
    return ratio >= thresholds[level][size];
  }

  /**
   * Convert hex color to RGB
   */
  private static hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  }
}

// Screen reader utilities
export class ScreenReader {
  /**
   * Create screen reader only content
   */
  static createSROnlyElement(text: string): HTMLSpanElement {
    const element = document.createElement('span');
    element.textContent = text;
    element.className = 'sr-only';
    
    Object.assign(element.style, {
      position: 'absolute',
      left: '-10000px',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
    });
    
    return element;
  }

  /**
   * Add accessible name to element
   */
  static addAccessibleName(element: HTMLElement, name: string): void {
    const srOnly = this.createSROnlyElement(name);
    element.appendChild(srOnly);
    
    const id = AriaManager.generateId('sr-name');
    srOnly.id = id;
    element.setAttribute('aria-labelledby', id);
  }

  /**
   * Add accessible description to element
   */
  static addAccessibleDescription(element: HTMLElement, description: string): void {
    const srOnly = this.createSROnlyElement(description);
    element.appendChild(srOnly);
    AriaManager.linkDescription(element, srOnly);
  }
}

// Form accessibility utilities
export class FormA11y {
  /**
   * Set up accessible form field with label and description
   */
  static setupField(
    field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
    label: HTMLLabelElement,
    options: {
      description?: HTMLElement;
      required?: boolean;
      invalid?: boolean;
      errorMessage?: HTMLElement;
    } = {}
  ): void {
    const { description, required, invalid, errorMessage } = options;
    
    // Link label
    AriaManager.linkLabel(field, label);
    
    // Link description
    if (description) {
      AriaManager.linkDescription(field, description);
    }
    
    // Set required
    if (required) {
      field.setAttribute('aria-required', 'true');
      field.setAttribute('required', '');
    }
    
    // Set invalid state
    if (invalid) {
      field.setAttribute('aria-invalid', 'true');
      if (errorMessage) {
        AriaManager.linkDescription(field, errorMessage);
      }
    } else {
      field.setAttribute('aria-invalid', 'false');
    }
  }

  /**
   * Validate form accessibility
   */
  static validateForm(form: HTMLFormElement): {
    valid: boolean;
    issues: string[];
  } {
    const issues: string[] = [];
    
    // Check all form controls have labels
    const controls = form.querySelectorAll('input, select, textarea');
    controls.forEach((control) => {
      const element = control as HTMLElement;
      const hasLabel = element.getAttribute('aria-labelledby') || 
                      element.getAttribute('aria-label') ||
                      form.querySelector(`label[for="${element.id}"]`);
      
      if (!hasLabel) {
        issues.push(`Form control without label: ${element.tagName}${element.id ? `#${element.id}` : ''}`);
      }
    });
    
    // Check required fields are marked
    const requiredFields = form.querySelectorAll('[required]');
    requiredFields.forEach((field) => {
      const element = field as HTMLElement;
      if (!element.getAttribute('aria-required')) {
        issues.push(`Required field missing aria-required: ${element.tagName}${element.id ? `#${element.id}` : ''}`);
      }
    });
    
    return {
      valid: issues.length === 0,
      issues
    };
  }
}

// Animation and motion utilities (respecting prefers-reduced-motion)
export class MotionA11y {
  /**
   * Check if user prefers reduced motion
   */
  static prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Apply animation only if user doesn't prefer reduced motion
   */
  static conditionalAnimation(
    _element: HTMLElement,
    animation: () => void,
    alternatives?: () => void
  ): void {
    if (this.prefersReducedMotion()) {
      alternatives?.();
    } else {
      animation();
    }
  }

  /**
   * Create motion-safe CSS class
   */
  static createMotionSafeClass(className: string, styles: Record<string, string>): void {
    const style = document.createElement('style');
    
    let css = `
      @media (prefers-reduced-motion: no-preference) {
        .${className} {
    `;
    
    Object.entries(styles).forEach(([property, value]) => {
      css += `${property}: ${value};\n`;
    });
    
    css += `
        }
      }
    `;
    
    style.textContent = css;
    document.head.appendChild(style);
  }
}

// Export utility functions for common use cases
export const a11yUtils = {
  // Quick setup functions
  setupButton: (button: HTMLButtonElement, label: string, description?: string) => {
    if (description) {
      const desc = ScreenReader.createSROnlyElement(description);
      button.appendChild(desc);
      AriaManager.linkDescription(button, desc);
    }
    button.setAttribute('aria-label', label);
  },

  setupDialog: (dialog: HTMLElement, title: string) => {
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    
    const titleElement = dialog.querySelector('h1, h2, h3, h4, h5, h6') as HTMLElement;
    if (titleElement) {
      AriaManager.linkLabel(dialog, titleElement);
    } else {
      dialog.setAttribute('aria-label', title);
    }
    
    return FocusManager.trapFocus(dialog);
  },

  setupCombobox: (
    input: HTMLInputElement,
    listbox: HTMLElement,
    options: HTMLElement[]
  ) => {
    const listboxId = AriaManager.generateId('listbox');
    listbox.id = listboxId;
    listbox.setAttribute('role', 'listbox');
    
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', listboxId);
    input.setAttribute('aria-expanded', 'false');
    
    options.forEach((option, index) => {
      option.setAttribute('role', 'option');
      option.id = `${listboxId}-option-${index}`;
    });
  },

  // Validation helpers
  validateAccessibility: (container: HTMLElement) => {
    const issues: string[] = [];
    
    // Check for missing alt text on images
    const images = container.querySelectorAll('img');
    images.forEach((img) => {
      if (!img.alt && img.getAttribute('role') !== 'presentation') {
        issues.push(`Image missing alt text: ${img.src || img.outerHTML.substring(0, 50)}`);
      }
    });
    
    // Check for heading hierarchy
    const headings = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    let prevLevel = 0;
    headings.forEach((heading) => {
      const level = parseInt(heading.tagName.substring(1));
      if (level > prevLevel + 1) {
        issues.push(`Heading hierarchy skip: ${heading.tagName} follows h${prevLevel || 'none'}`);
      }
      prevLevel = level;
    });
    
    return {
      valid: issues.length === 0,
      issues
    };
  }
};

// CSS-in-JS helper for screen reader only content
export const srOnlyStyles = {
  position: 'absolute' as const,
  left: '-10000px',
  width: '1px',
  height: '1px',
  overflow: 'hidden' as const,
};