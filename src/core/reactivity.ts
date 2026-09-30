type Effect = {
  dependences: number[]
  func: () => void
}

type ReactiveSetter<T> = (newValue: T | ((current: T) => T)) => void

type ReactiveGetter<T = any> = ((noEffect?: boolean) => T) & {
  increment: (by?: number) => void
  decrement: (by?: number) => void
  switch: () => void
  setValue: ReactiveSetter<T>
  push: (...values: T[]) => void
  filter: (cb: (value: T) => boolean) => void
  setProp: (cb: (value: T) => void) => void
  reset: () => void
  isReactive: boolean
  id: number
}

let currentEffect: Effect | null = null
const effects: Effect[] = []

export const newState = () => {
  const states: any[] = []

  let mounts: Array<() => void> = []
  let destroys: Array<() => void> = []

  const newReactive = (
    init: any,
    {
      beforeUpdate = null,
      afterUpdate = null
    }: {
      beforeUpdate?: ((newValue: any, oldValue: any) => void) | null
      afterUpdate?: ((newValue: any, oldValue: any) => void) | null
    } = {}
  ) => {
    const id = states.length
    states[id] = init
    if (typeof init === 'object') {
      if (Array.isArray(init)) {
        init = [...init]
      } else if (init !== null && init !== undefined) {
        init = { ...init }
      }
    }

    const getter = ((noEffect?: boolean) => {
      if (noEffect) return states[id]
      if (currentEffect && !currentEffect.dependences.includes(id)) {
        currentEffect.dependences.push(id)
      }
      return states[id]
    }) as ReactiveGetter

    const setter: ReactiveSetter<any> = (newValue) => {
      if (typeof newValue === 'function') {
        newValue = newValue(getter(true))
      }

      const oldValue = states[id]
      if (beforeUpdate) beforeUpdate(newValue, oldValue)
      states[id] = newValue
      if (afterUpdate) afterUpdate(newValue, oldValue)
      if (currentEffect) return
      effects.forEach((eff) => {
        if (eff.dependences.includes(id)) {
          eff.func()
        }
      })
    }

    getter.increment = (by = 1) => setter((p: any) => p + by)
    getter.decrement = (by = 1) => setter((p: any) => p - by)
    getter.switch = () => setter((p: any) => !p)
    getter.setValue = setter
    getter.push = (...values: any[]) => setter((p: any) => [...p, ...values])
    getter.filter = (cb: (value: any) => boolean) => setter((p: any) => [...p.filter(cb)])
    getter.setProp = (cb: (value: any) => void) => setter((p: any) => {
      cb(p)
      if (Array.isArray(p)) {
        return [...p]
      }
      return { ...p }
    })
    getter.reset = () => {
      if (typeof init === 'object') {
        if (Array.isArray(init)) {
          setter([...init])
        } else if (init !== null && init !== undefined) {
          setter({ ...init })
        }
      } else {
        setter(init)
      }
    }
    getter.isReactive = true
    getter.id = id

    return getter
  }

  const newEffect = (
    cb: () => void,
    {
      immediate = false,
      isComputed = false
    }: {
      immediate?: boolean
      isComputed?: boolean
    } = {}
  ) => {
    void isComputed
    const run = () => {
      currentEffect = { dependences: [], func: cb }
      cb()
      effects.push(currentEffect)

      currentEffect = null
    }
    if (immediate) {
      run()
    } else {
      onMount(run)
    }
  }

  const newComputed = (cb: () => any) => {
    const variable = newReactive(cb()) as ReactiveGetter
    newEffect(() => variable.setValue(cb()))
    return variable
  }

  let isMounted = false
  const onMount = (cb: () => void) => (isMounted ? cb() : mounts.push(cb))
  const onDestroy = (cb: () => void) => destroys.push(cb)

  const triggerMounts = () => {
    mounts.forEach((cb) => cb())
    mounts = []
    isMounted = true
  }

  const triggerDestroys = () => {
    destroys.forEach((cb) => cb())
    destroys = []
  }

  const newStorage = (
    name: string,
    init: any = null,
    parser: (value: string | null) => any = (value) => value,
    getValue = false
  ) => {
    const store = newReactive(
      (getValue ? parser(localStorage.getItem(name)) : null) ?? init
    ) as ReactiveGetter

    newEffect(() => {
      const value = typeof store() === 'object' ? JSON.stringify(store()) : store()
      localStorage.setItem(name, String(value ?? ''))
    })
    return store
  }

  return {
    state: newReactive,
    effect: newEffect,
    newEffect,
    newReactive,
    onMount,
    onDestroy,
    triggerMounts,
    triggerDestroys,
    newComputed,
    newStorage,
    suspenses: {}
  }
}
