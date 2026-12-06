/**
 * Offcanvas – a panel at the edge of the viewport, based on <dialog> + showModal().
 *
 * The browser provides Escape, the focus trap, the backdrop, the inert rest of the page and focus
 * return. This class adds what it can't do: placement, an animated close, closing on backdrop click,
 * the scroll lock, the triggers' ARIA state and events.
 *
 *   <button type="button" data-cat-toggle="menu">Menü</button>
 *   <dialog id="menu" data-cat-offcanvas data-cat-placement="start">…</dialog>
 *
 *   const menu = new Offcanvas(document.getElementById('menu')!, { on: { open: () => {} } })
 *
 * A data-cat-toggle inside the dialog closes it (outside triggers are inert while it is open).
 */

const PREFIX = 'cat'
const NAME = 'offcanvas'

export type OffcanvasPlacement = 'top' | 'bottom' | 'start' | 'end'
export type OffcanvasState = 'opening' | 'open' | 'closing' | 'closed'
export type OffcanvasEvent = 'open' | 'close'

export interface OffcanvasOptions {
	/** Overrides data-cat-placement from the markup. Default: `start`. */
	placement?: OffcanvasPlacement
	/** Callbacks, fired when opening resp. closing starts. Also dispatched as DOM events `cat:offcanvas:open|close`. */
	on?: Partial<Record<OffcanvasEvent, (offcanvas: Offcanvas) => void>>
}

const PLACEMENTS: readonly string[] = ['top', 'bottom', 'start', 'end']
const SCROLL_LOCK_CLASS = `${PREFIX}-scroll-lock`
const attr = (name: string): string => `data-${PREFIX}-${name}`

const instances = new WeakMap<HTMLDialogElement, Offcanvas>()
let scrollLocks = 0

/** Longest `transition-duration + transition-delay` of an element, in ms. */
function transitionTime(element: Element): number {
	const style = getComputedStyle(element)
	const toMs = (value: string): number[] =>
		value.split(',').map((part) => {
			const n = parseFloat(part)
			return Number.isNaN(n) ? 0 : part.trim().endsWith('ms') ? n : n * 1000
		})
	const durations = toMs(style.transitionDuration)
	const delays = toMs(style.transitionDelay)

	return Math.max(0, ...durations.map((duration, i) => duration + (delays[i % delays.length] ?? 0)))
}

export class Offcanvas {
	readonly element: HTMLDialogElement
	private readonly options: OffcanvasOptions
	private readonly abort = new AbortController()
	private timer: ReturnType<typeof setTimeout> | undefined
	private locked = false

	static getInstance(element: Element): Offcanvas | null {
		return element instanceof HTMLDialogElement ? (instances.get(element) ?? null) : null
	}

	constructor(element: Element, options: OffcanvasOptions = {}) {
		if (!(element instanceof HTMLDialogElement)) {
			throw new TypeError('Offcanvas: das Element muss ein <dialog> sein.')
		}
		if (instances.has(element)) {
			throw new Error('Offcanvas: das Element ist bereits initialisiert – erst destroy() aufrufen.')
		}

		this.element = element
		this.options = options
		instances.set(element, this)

		const placement = options.placement ?? element.getAttribute(attr('placement'))
		element.setAttribute(attr(NAME), '')
		element.setAttribute(attr('placement'), placement && PLACEMENTS.includes(placement) ? placement : 'start')

		const { signal } = this.abort
		document.addEventListener('click', this.onDocumentClick, { signal })
		element.addEventListener('click', this.onDialogClick, { signal })
		element.addEventListener('cancel', this.onCancel, { signal })
		element.addEventListener('close', this.onClose, { signal })

		this.setState('closed')
		if (element.open) {
			// `open` in the markup means non-modal; reopen it as a modal panel.
			element.close()
			this.open()
		}
	}

	get state(): OffcanvasState {
		return (this.element.getAttribute(attr('state')) as OffcanvasState | null) ?? 'closed'
	}

	get isOpen(): boolean {
		return this.state === 'opening' || this.state === 'open'
	}

	open(): void {
		if (this.isOpen) return

		this.cancelTransition()
		if (!this.element.open) this.element.showModal()
		this.lockScroll(true)
		this.setState('opening')
		this.emit('open')
		this.afterTransition(() => this.setState('open'))
	}

	close(): void {
		if (!this.isOpen) return

		this.cancelTransition()
		this.setState('closing')
		this.emit('close')
		// The native `close` event (onClose) finishes the state.
		this.afterTransition(() => this.element.close())
	}

	toggle(): void {
		if (this.isOpen) this.close()
		else this.open()
	}

	/** Removes all listeners, closes the dialog without animation and releases the scroll lock. */
	destroy(): void {
		this.abort.abort()
		this.cancelTransition()
		if (this.element.open) this.element.close()
		this.lockScroll(false)
		this.element.removeAttribute(attr('state'))
		for (const trigger of this.triggers()) trigger.removeAttribute('aria-expanded')
		instances.delete(this.element)
	}

	private triggers(): HTMLElement[] {
		const id = this.element.id
		if (!id) return []
		return Array.from(document.querySelectorAll<HTMLElement>(`[${attr('toggle')}="${CSS.escape(id)}"]`))
	}

	private setState(state: OffcanvasState): void {
		this.element.setAttribute(attr('state'), state)
		const expanded = String(state === 'opening' || state === 'open')
		for (const trigger of this.triggers()) {
			trigger.setAttribute('aria-controls', this.element.id)
			trigger.setAttribute('aria-expanded', expanded)
		}
	}

	private emit(type: OffcanvasEvent): void {
		this.options.on?.[type]?.(this)
		this.element.dispatchEvent(new CustomEvent(`${PREFIX}:${NAME}:${type}`, { bubbles: true, detail: { offcanvas: this } }))
	}

	/** Runs `callback` once the CSS transition of the current state is over (immediately without one). */
	private afterTransition(callback: () => void): void {
		const time = transitionTime(this.element)
		if (time === 0) {
			callback()
			return
		}
		this.timer = setTimeout(() => {
			this.timer = undefined
			callback()
		}, time)
	}

	private cancelTransition(): void {
		clearTimeout(this.timer)
		this.timer = undefined
	}

	private lockScroll(lock: boolean): void {
		if (lock === this.locked) return
		this.locked = lock
		scrollLocks += lock ? 1 : -1
		document.documentElement.classList.toggle(SCROLL_LOCK_CLASS, scrollLocks > 0)
	}

	private onDocumentClick = (event: MouseEvent): void => {
		const target = event.target instanceof Element ? event.target : null
		const trigger = target?.closest(`[${attr('toggle')}]`)
		if (trigger && this.element.id && trigger.getAttribute(attr('toggle')) === this.element.id) {
			event.preventDefault()
			this.toggle()
			return
		}

		// While the modal is open the rest of the page is inert: a click on an area the backdrop leaves
		// free (--cat-offcanvas-offset, e.g. the header with its burger button) lands on <html>.
		if (this.isOpen && target && !this.element.contains(target)) this.close()
	}

	/** A click on the ::backdrop is reported on the dialog itself, outside its box. */
	private onDialogClick = (event: MouseEvent): void => {
		if (event.target !== this.element || !this.isOpen) return

		const rect = this.element.getBoundingClientRect()
		const inside =
			event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
		if (!inside) this.close()
	}

	/** Escape: animate instead of the browser's instant close. */
	private onCancel = (event: Event): void => {
		event.preventDefault()
		this.close()
	}

	/** Also reached when the dialog is closed natively, e.g. by <form method="dialog">. */
	private onClose = (): void => {
		this.cancelTransition()
		if (this.state !== 'closing') this.emit('close')
		this.lockScroll(false)
		this.setState('closed')
	}
}
