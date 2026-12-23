import { Component, type ReactNode } from 'react';

// Overlay (novidades, onboarding, consentimento) que quebra não pode derrubar a
// tela inteira: some em silêncio e a home continua de pé.
export class SilentBoundary extends Component<{ children: ReactNode }, { quebrou: boolean }> {
  state = { quebrou: false };
  static getDerivedStateFromError() { return { quebrou: true }; }
  componentDidCatch(error: unknown) { console.error('overlay isolado quebrou', error); }
  render() { return this.state.quebrou ? null : this.props.children; }
}
