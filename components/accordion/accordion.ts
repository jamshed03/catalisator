/**
 * Accordion – a group of <details>/<summary> elements.
 *
 * Opening, closing, keyboard and screen-reader support are native. Exclusivity ("only one open")
 * comes from the native `name` attribute; this class adds it on request, emulates it in browsers
 * without support, and turns the native `toggle` events into open/close events.
 *
 *   <div data-cat-accordion data-cat-exclusive>
 *     <details><summary>Frage 1</summary><p>…</p></details>
 *     <details><summary>Frage 2</summary><p>…</p></details>
 *   </div>
 *
 *   const faq = new Accordion(document.querySelector('[data-cat-accordion]')!)
 */

const PREFIX = 'cat'
const NAME = 'accordion'

export type AccordionEvent = 'open' | 'close'
export type AccordionItem = HTMLDetailsElement | number

export interface AccordionOptions {
	/** Only one item open at a time. Overrides data-cat-exclusive. A `name` already in the markup wins. */
	exclusive?: boolean
	/** Callbacks per item. Also dispatched as DOM events `cat:accordion:open|close` (detail: { item, accordion }). */
	on?: Partial<Record<AccordionEvent, (item: HTMLDetailsElement, accordion: Accordion) => void>>
}

const attr = (name: string): string => `data-${PREFIX}-${name}`
const supportsName = 'name' in HTMLDetailsElement.prototype

const instances = new WeakMap<HTMLElement, Accordion>()
let counter = 0

export class Accordion {
	readonly element: HTMLElement
	private readonly options: AccordionOptions
	private readonly abort = new AbortController()
	private readonly namedByUs = new Set<HTMLDetailsElement>()

	static getInstance(element: Element): Accordion | null {
		return element instanceof HTMLElement ? (instances.get(element) ?? null) : null
	}

	constructor(element: Element, options: AccordionOptions = {}) {
		if (!(element instanceof HTMLElement)) {
			throw new TypeError('Accordion: ungültiges Element.')
		}
		if (instances.has(element)) {
			throw new Error('Accordion: das Element ist bereits initialisiert – erst destroy() aufrufen.')
		}

		this.element = element
		this.options = options
		instances.set(element, this)
		element.setAttribute(attr(NAME), '')

		if (options.exclusive ?? element.hasAttribute(attr('exclusive'))) {
			const name = this.items.find((item) => item.name)?.name || `${PREFIX}-${NAME}-${++counter}`
			for (const item of this.items) {
				if (item.name) continue
				item.name = name
				this.namedByUs.add(item)
			}
		}

		// `toggle` does not bubble – listen in the capture phase.
		element.addEventListener('toggle', this.onToggle, { capture: true, signal: this.abort.signal })
	}

	/** The direct <details> children. */
	get items(): HTMLDetailsElement[] {
		return Array.from(this.element.querySelectorAll<HTMLDetailsElement>(':scope > details'))
	}

	open(item: AccordionItem): void {
		const details = this.resolve(item)
		if (details) details.open = true
	}

	close(item: AccordionItem): void {
		const details = this.resolve(item)
		if (details) details.open = false
	}

	toggle(item: AccordionItem): void {
		const details = this.resolve(item)
		if (details) details.open = !details.open
	}

	closeAll(): void {
		for (const item of this.items) item.open = false
	}

	/** Removes the listener and the `name` attributes this instance added. Open items stay open. */
	destroy(): void {
		this.abort.abort()
		for (const item of this.namedByUs) item.removeAttribute('name')
		this.namedByUs.clear()
		instances.delete(this.element)
	}

	private resolve(item: AccordionItem): HTMLDetailsElement | null {
		if (typeof item === 'number') return this.items[item] ?? null
		return item.parentElement === this.element ? item : null
	}

	private emit(type: AccordionEvent, item: HTMLDetailsElement): void {
		this.options.on?.[type]?.(item, this)
		this.element.dispatchEvent(
			new CustomEvent(`${PREFIX}:${NAME}:${type}`, { bubbles: true, detail: { item, accordion: this } }),
		)
	}

	private onToggle = (event: Event): void => {
		const item = event.target
		if (!(item instanceof HTMLDetailsElement) || item.parentElement !== this.element) return

		if (item.open) {
			// Older browsers ignore `name` on <details>: close the siblings ourselves.
			const name = item.getAttribute('name')
			if (!supportsName && name) {
				for (const other of this.items) {
					if (other !== item && other.open && other.getAttribute('name') === name) other.open = false
				}
			}
			this.emit('open', item)
		} else {
			this.emit('close', item)
		}
	}
}
