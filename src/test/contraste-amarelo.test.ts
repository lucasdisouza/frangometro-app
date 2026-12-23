import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Lucas (23/12/2026): "amarelo e branco não funciona bem" — print Dados
// base com "Masculino" selecionado em branco sobre amarelo no tema escuro.
// Causa: :root[data-mode=dark] .tool-button{color:var(--foreground)} vencia
// o color:var(--ink) do selecionado. Trava a regra global de texto preto
// em botão selecionado amarelo, sem quebrar os invertidos de propósito.
describe('contraste amarelo x branco', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const fix = css.slice(css.indexOf('Contraste amarelo x branco'));

  it('selecionado (checked/pressed/selected/active) sempre texto preto', () => {
    for (const state of [
      'button[aria-checked=true]',
      'button[aria-pressed=true]',
      'button[aria-selected=true]',
      'button[data-selected=true]',
      'button[data-active=true]',
    ]) {
      expect(fix).toContain(state);
    }
    expect(fix).toContain('{color:#14130e!important}');
    // filhos (span/svg) também, senão o texto interno volta a sumir
    expect(fix).toContain('button[aria-checked=true]:not(.e-tabs button):not(.meal-mode):not(.hv-chip):not(.hv-segment button):not(.suggestion-pref button):not(.tcal-plans button) *');
  });

  it('invertidos/tintados de propósito ficam fora da regra', () => {
    for (const excluded of [
      ':not(.e-tabs button)',
      ':not(.frangada-tabs button)',
      ':not(.ofertas-cats button)',
      ':not(.dt-options button)',
      ':not(.granja-day)',
      ':not(.ob-card)',
      ':not(.meal-mode)',
      ':not(.hv-segment button)',
    ]) {
      expect(fix).toContain(excluded);
    }
  });

  it('regra mora no fim do CSS principal, depois do dark genérico', () => {
    expect(css.indexOf('Contraste amarelo x branco')).toBeGreaterThan(
      css.lastIndexOf(':root[data-mode=dark] .tool-button{'),
    );
  });
});
