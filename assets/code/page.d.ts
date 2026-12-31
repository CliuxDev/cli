/** One element of the page. */
interface PageElement {
  /** Its own id. */
  readonly id: string
  /** What kind of element it is: 'button', 'text', 'image'. */
  readonly type: string
  /** The words in it. */
  text: string
  /** Its contents as HTML. Scripts, forms, frames and event attributes are left out of what you set. */
  html: string
  /** The address of its picture or video. */
  src: string
  /** What a visitor typed into it. */
  value: string
  /** Where it links to. */
  link: string
  /** The hint an empty field shows. */
  placeholder: string

  onClick(handler: (event: MouseEvent) => void): this
  onDblClick(handler: (event: MouseEvent) => void): this
  onMouseEnter(handler: (event: MouseEvent) => void): this
  onMouseLeave(handler: (event: MouseEvent) => void): this
  onKeyDown(handler: (event: KeyboardEvent) => void): this
  onKeyUp(handler: (event: KeyboardEvent) => void): this
  /** Every time what is typed into it changes. */
  onInput(handler: (event: Event) => void): this
  onFocus(handler: (event: FocusEvent) => void): this
  onBlur(handler: (event: FocusEvent) => void): this
  /** When the form is sent. The page does not leave for it. */
  onSubmit(handler: (event: Event) => void): this
  /** Each time a tenth of it comes into view. */
  onViewportEnter(handler: () => void): this
  /** Each time it goes out of view, and once at the start if it is out of view then. */
  onViewportLeave(handler: () => void): this

  show(): this
  hide(): this
  /** Hides it when it shows, shows it when it is hidden. */
  toggle(): this
  /** Hides it and gives up its height. */
  collapse(): this
  /** Undoes collapse(). */
  expand(): this
  enable(): this
  /** Greys it out and stops it answering. */
  disable(): this

  /** Sets one CSS property: style('backgroundColor', 'red'). */
  style(property: string, value: string): this
  /** Sets several CSS properties. */
  style(properties: Record<string, string>): this
  addClass(name: string): this
  removeClass(name: string): this
  toggleClass(name: string): this
  hasClass(name: string): boolean

  /** Reads an attribute; null when it has none. */
  attr(name: string): string | null
  /** Sets an attribute. */
  attr(name: string, value: string): this
  removeAttr(name: string): this

  /** Scrolls the page to it, smoothly unless you say otherwise. */
  scrollTo(options?: ScrollIntoViewOptions): this
  focus(): this
  blur(): this
  /**
   * Moves CSS properties to new values, and answers when it is done. A plain
   * number is pixels, except for opacity and scale. 'x' and 'y' move it.
   */
  animate(properties: Record<string, string | number>, options?: PageAnimation): Promise<void>
}

interface PageAnimation {
  /** Milliseconds; 400 unless you say otherwise. */
  duration?: number
  /** Milliseconds before it starts. */
  delay?: number
  /** A CSS timing function; 'ease' unless you say otherwise. */
  easing?: string
}

/** Every element of one kind. What you call on it is done to each of them. */
interface PageElements {
  readonly length: number
  forEach(each: (element: PageElement, index: number, all: PageElement[]) => void): this
  map<T>(each: (element: PageElement, index: number, all: PageElement[]) => T): T[]
  filter(keep: (element: PageElement, index: number, all: PageElement[]) => unknown): PageElement[]

  /** Sets the words in each. To read them, go through forEach or map. */
  set text(words: string)
  /** Sets the contents of each as HTML. */
  set html(markup: string)

  onClick(handler: (event: MouseEvent) => void): this
  onDblClick(handler: (event: MouseEvent) => void): this
  onMouseEnter(handler: (event: MouseEvent) => void): this
  onMouseLeave(handler: (event: MouseEvent) => void): this
  show(): this
  hide(): this
  toggle(): this
  collapse(): this
  expand(): this
  enable(): this
  disable(): this
  addClass(name: string): this
  removeClass(name: string): this
  toggleClass(name: string): this
  style(property: string, value: string): this
  style(properties: Record<string, string>): this
  animate(properties: Record<string, string | number>, options?: PageAnimation): Promise<void[]>
}

/** The kinds $w() finds all of at once. */
type PageElementKind = 'Button' | 'Text' | 'Image' | 'Video' | 'Container' | 'Section' | 'Link' | 'Form' | 'Input' | 'Icon' | 'Shape'

interface PageStorage {
  /** What was kept under this name; null when nothing was. */
  get(key: string): any
  /** Keeps anything JSON can hold. A browser that refuses storage keeps nothing and says nothing. */
  set(key: string, value: unknown): void
  remove(key: string): void
}

interface PageApi {
  /** Runs once the page is ready to be changed. Put your code in here. */
  onReady(run: () => void): void
  /** The same as $w(). */
  getElement: typeof $w
  /** The words on the browser's tab. */
  title: string
  /** This page's address without the site's: '/prices'. */
  readonly path: string
  /** The parts of the path: ['blog', 'first-post']. */
  readonly params: string[]
  /** What follows the ? in the address, by name. */
  readonly query: Record<string, string>
  /** Scrolls to an element: scrollTo('#prices'). */
  scrollTo(selector: string, options?: ScrollIntoViewOptions): void
  /** Shows a short message at the foot of the page for three seconds. */
  showToast(message: string, type?: 'success' | 'error' | 'warning' | 'info'): void
  /** Kept in this browser until you remove it. */
  readonly storage: PageStorage
  /** Kept until this tab is closed. */
  readonly session: PageStorage
}

/** One item of a collection: its fields by name, and these three. */
interface CollectionItem {
  readonly _id: string
  readonly _createdAt: string
  readonly _updatedAt: string
  [field: string]: any
}

/** The published items of a collection. Await it for the list: await $cms.getCollection('team').find().limit(3) */
interface CollectionQuery extends PromiseLike<CollectionItem[]> {
  /** Every published item. To narrow the list, filter what it answers. */
  find(): this
  /** The order; newest first unless you say otherwise. */
  sort(field: 'createdAt' | 'updatedAt' | 'publishedAt' | 'slug', direction?: 'asc' | 'desc'): this
  /** How many at most: 50 unless you say otherwise, 100 at most. */
  limit(count: number): this
  /** How many to pass over first. */
  skip(count: number): this
  /** The first item; null when there is none. */
  findOne(): Promise<CollectionItem | null>
  count(): Promise<number>
}

interface CmsApi {
  /** A collection by its short name, as the Content screen shows it. */
  getCollection(slug: string): CollectionQuery
}

/** What fetch() takes; a plain object as the body is sent as JSON. */
type HttpOptions = Omit<RequestInit, 'body'> & { body?: BodyInit | object | null }

interface HttpApi {
  get(url: string, options?: RequestInit): Promise<Response>
  post(url: string, options?: HttpOptions): Promise<Response>
  put(url: string, options?: HttpOptions): Promise<Response>
  delete(url: string, options?: RequestInit): Promise<Response>
  fetch(url: string, options?: RequestInit): Promise<Response>
}

interface RouterApi {
  /** Opens another page: navigateTo('/prices', { plan: 'yearly' }). */
  navigateTo(path: string, query?: Record<string, string | number | boolean>): void
  back(): void
  forward(): void
  readonly currentPath: string
  readonly params: string[]
  readonly query: Record<string, string>
  /** When the visitor goes back or forward without leaving the page. */
  onRouteChange(handler: (path: string) => void): void
}

interface Member {
  readonly isLoggedIn: boolean
  /** Empty for a visitor who is not logged in. */
  readonly email: string
  /** Empty for a visitor who is not logged in. */
  readonly name: string
}

/** The visitor, as a member of this site. Settled inside $page.onReady. */
interface UserApi extends Member {
  /** Answers once it is known who the visitor is. */
  ready(): Promise<Member>
  /** Opens the site's login page and comes back here. */
  promptLogin(): void
}

/** The element with this name or id: $w('#buyButton'). null when the page has none. */
declare function $w(selector: `#${string}`): PageElement | null
/** Every element of a kind: $w('Button'). */
declare function $w(kind: PageElementKind): PageElements
declare const $page: PageApi
declare const $cms: CmsApi
declare const $http: HttpApi
declare const $router: RouterApi
declare const $user: UserApi
