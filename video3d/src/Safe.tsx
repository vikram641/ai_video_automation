import React from 'react';

/** One broken object must never kill the whole render: it just disappears (and logs). */
export class Safe extends React.Component<{name: string; children: React.ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {
    return {failed: true};
  }
  componentDidCatch(e: unknown) {
    console.error(`[object-error] ${this.props.name}: ${String(e)}`);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
