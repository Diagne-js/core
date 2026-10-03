import { newState } from './reactivity.js'
import { compile } from './compiler/index.js'

export const suspenses: Record<string, () => void> = {}

export const createElement = (
  tag: string,
  props: Record<string, any> = {},
  children: any = [],
  state: any
) => {
  const el = document.createElement(tag)

  Object.keys(props).forEach((prop) => {
    let value = props[prop]
    if (prop.startsWith('on')) {
      el.addEventListener(prop.slice(2), value)
    } else if (prop === 'syncvalue') {
      const reactiveValue = value
      const inputEl = el as HTMLInputElement
      value = reactiveValue()
      inputEl.value = String(value)
      prop = prop.slice(4)
      state.effect(() => {
        inputEl.value = String(reactiveValue())
      })
      el.addEventListener('input', (e: Event) => {
        reactiveValue.setValue((e.target as HTMLInputElement).value)
      })
    } else if (prop === 'ref') {
      el.removeAttribute('ref')
      value().setValue(el)
    } else if (typeof value === 'function') {
      if (prop === 'style' && typeof value() === 'object') {
        const style = el.style as unknown as Record<string, string>
        Object.keys(value()).forEach((v) => {
          style[v] = String(value()[v])
          state.effect(() => {
            style[v] = String(value()[v])
          })
        })
        return
      } else if (prop === 'class') {
        el.className = value()
        state.effect(() => {
          el.className = value()
        })
        return
      }
      const elementTarget = el as Record<string, any>
      elementTarget[prop] = value()
      state.effect(() => {
        elementTarget[prop] = value()
      })
    } else {
      if (prop === 'style' && typeof value === 'object') {
        const style = el.style as unknown as Record<string, string>
        Object.keys(value).forEach((v) => {
          style[v] = String(value[v])
        })
        return
      }
      el.setAttribute(prop, value)
    }
  })

  if (!Array.isArray(children)) {
    children = [children]
  }

  children.forEach((child: any) => {
    if (Array.isArray(child)) {
      child.forEach((c) => {
        el.append(c)
      })
    } else {
      el.append(child)
    }
  })
  return el
}

export const els = (state: any) => {
  const text = (content: any) => {
    let v = content
    let t = document.createTextNode(v)

    if (typeof content === 'function') {
      v = v()
      t = document.createTextNode(v)
      state.effect(() => {
        t.textContent = content()
      })
    }

    return t
  }

  const element = (tag: string) => (props: Record<string, any> = {}, children: any = []) =>
    createElement(tag, props, children, state)

  const br = (props: Record<string, any> = {}) => createElement('br', props, [], state)

  const Spacing = (num = 1) => {
    const children = Array.from({ length: num }).map(() => br())
    return element('div')({}, children)
  }

  const If = (condition: () => boolean, children: any[]) => {
    console.log("conditionnnnnnnnnnnnnnnnn", condition)
    if (children.length === 0) {
      throw new SyntaxError('an @If Macro must receive at least one child')
    }
    const [child, ...fallbacks] = children
    console.log("childdddddddddddddddddd", fallbacks)
    const fallback = document.createComment('fallback')
    let currentEl: Node = fallback

    if (condition()) currentEl = child
    else if (
      fallbacks.length > 0 &&
      fallbacks.filter((f: any) => f.type !== 'else').find((f: any) => f.condition())
    ) {
      const f = fallbacks.filter((fb: any) => fb.type !== 'else').find((item: any) => item.condition())
      if (f) currentEl = f.child
    } else {
      const elseItem = fallbacks.find((f: any) => f.type === 'else')
      if (elseItem) {
        currentEl = elseItem.child
      } else {
        currentEl = fallback
      }
    }

    state.effect(() => {
      if (condition()) {
        if (currentEl === child) return
        currentEl.parentElement?.replaceChild(child, currentEl)
        currentEl = child
      } else if (
        fallbacks.length > 0 &&
        fallbacks.filter((f: any) => f.type !== 'else').find((f: any) => f.condition())
      ) {
        const f = fallbacks.filter((fb: any) => fb.type !== 'else').find((item: any) => item.condition())
        if (f && currentEl === f.child) return
        if (f) {
          currentEl.parentElement?.replaceChild(f.child, currentEl)
          currentEl = f.child
        }
      } else {
        const elseItem = fallbacks.find((f: any) => f.type === 'else')
        if (elseItem) {
          if (currentEl === elseItem.child) return
          currentEl.parentElement?.replaceChild(elseItem.child, currentEl)
          currentEl = elseItem.child
        } else {
          if (currentEl === fallback) return
          currentEl.parentElement?.replaceChild(fallback, currentEl)
          currentEl = fallback
        }
      }
    })
    return currentEl
  }

  const Else = (child: Node) => ({ type: 'else', child })

  const ElseIf = (condition: () => boolean, child: Node) => ({
    type: 'else if',
    child,
    condition
  })

  const ForEach = (array: any[], fallback: any[] = []) => {
    fallback = fallback.filter(Boolean)
    const reactiveArray = array as any
    const value = () => (reactiveArray.isReactive ? reactiveArray() : reactiveArray)
    const tracker = document.createComment('tracker')

    return {
      render: (cb: (...params: any[]) => any[]) => {
        let nodes: Node[] = []

        state.effect(() => {
          nodes.forEach((n) => (n as ChildNode).remove())
          nodes = []
          if (value().length === 0) {
            nodes.push(...fallback)
          }
          value().forEach((...params: any[]) => {
            const addedNodes = cb(...params)
            let last = nodes[nodes.length - 1] || tracker

            if (last.parentElement) {
              addedNodes.forEach((node: Node) => {
                last.parentElement?.insertBefore(node, last.nextSibling)
                last = node
              })
              nodes.push(...addedNodes)
            }
          })
        })

        return tracker
      }
    }
  }

  const Render = (toRender: any) => toRender

  const Suspense = async (
    getData: () => Promise<any>,
    render: (state: any) => Node | Node[] | Promise<Node | Node[]>,
    name?: string
  ) => {
    const res = state.newReactive({ data: null, type: 'loading', error: null })
    
    const _fetch = () => {
      res.setProp((r: any) => {
        r.type = 'loading'
      });
      console.log(getData);
      getData().then((result) => {
        res.setProp((r: any) => {
          r.data = result
          r.type = 'success'
        })
      }).catch((err: any) => {
        res.setProp((r: any) => {
          r.error = err
          r.type = 'error'
        })
      })
      return true
    }
    if (name) {
      suspenses[name] = _fetch
    }
    _fetch()
    return await render(res)
  }

  const observeLifecycle = (
    node: Node,
    triggerMounts: () => void,
    triggerDestroys: () => void
  ) => {
    let wasConnected = false
    const observer = new MutationObserver(() => {
      if (node.isConnected) {
        wasConnected = true
        triggerMounts()
      } else if (wasConnected) {
        observer.disconnect()
        triggerDestroys()
      }
    })

    observer.observe(document, {
      childList: true,
      subtree: true
    })
  }

  const api = {
    text,
    br,
    Spacing,
    If,
    ElseIf,
    Else,
    ForEach,
    Render,
    Suspense,
    observeLifecycle
  }

  return new Proxy(api, {
    get(target, property, receiver) {
      if (typeof property !== 'string' || property in target) {
        return Reflect.get(target, property, receiver)
      }
      return element(property)
    }
  }) as typeof api & Record<string, any>
}

let config: Record<string, any> = [] as any

let compId = 0
export const comp = (cb: (ctx: any) => any) => {
  return (props: Record<string, any> = {}) => {
    const state = newState()
    let blocks: ReturnType<typeof els> | null = null
    try {
      blocks = els(state)
    } catch (err) {
      console.error(err)
    }

    const node = cb({ ...state, ...blocks, props, shared: config.shared || [] })
    node.setAttribute('d-component-id', String(compId))
    blocks?.observeLifecycle(node, state.triggerMounts, state.triggerDestroys)
    compId++
    return node
  }
}

const changeContent = async (path: string): Promise<void> => {
  void path
}

export const compileFile = async (path: string) => {
  const res = await fetch(`./src/routes${path}page.svelte`)
  if (!res.ok) {
    await changeContent('/404')
  }
  const text = await res.text()
  const module = compile(text)

  return module
}

export const render = async (component: () => Promise<any>, el: string, conf: Record<string, any> = {}) => {
  config = conf
  document.querySelector(el)?.appendChild(await component())
}
