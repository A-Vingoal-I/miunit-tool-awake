import type { Mode } from '../shared.ts'

type BlockerType = 'prevent-app-suspension' | 'prevent-display-sleep'
export type Native = {
  start(type: BlockerType): number
  stop(id: number): unknown
  isStarted(id: number): boolean
}

/** Holds the one system request that keeps the computer awake. */
export class Power {
  private blocker?: { id: number; type: BlockerType }
  private native: Native

  constructor(native: Native) {
    this.native = native
  }

  /** Brings the system request in line and tells whether the system is honoring it. */
  apply(mode: Mode, agentsWorking: boolean): boolean {
    const needed: BlockerType | undefined =
      mode === 'screen'
        ? 'prevent-display-sleep'
        : mode === 'on' || (mode === 'agent' && agentsWorking)
          ? 'prevent-app-suspension'
          : undefined
    if (this.blocker && (this.blocker.type !== needed || !this.native.isStarted(this.blocker.id))) {
      this.native.stop(this.blocker.id)
      this.blocker = undefined
    }
    if (needed && !this.blocker) {
      const id = this.native.start(needed)
      if (this.native.isStarted(id)) this.blocker = { id, type: needed }
    }
    return !!this.blocker
  }
}
