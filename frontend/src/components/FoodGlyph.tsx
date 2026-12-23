import type { ReactNode } from 'react'

/** 26×26 flat drawings of the eight simulated products, keyed by SKU prefix. */
const GLYPH: Record<string, ReactNode> = {
  AVOC: (
    <>
      <path d="M13 2 C18 2 18 9 21 14 A8.5 8.5 0 1 1 5 14 C8 9 8 2 13 2 Z" fill="#3F6B2A" />
      <path d="M13 5 C16 5 16 10 18.5 14.5 A6 6 0 1 1 7.5 14.5 C10 10 10 5 13 5 Z" fill="#D7E59A" />
      <circle cx="13" cy="17" r="3.6" fill="#7A4B25" />
    </>
  ),
  BANA: (
    <>
      <path d="M4 7 C5 19 15 25 24 18 C16 19 10 14 8 5 Z" fill="#F6C93B" />
      <path d="M4 7 L6 2.5 L8 5 Z" fill="#7A5B1E" />
    </>
  ),
  MILK: (
    <>
      <path d="M7 10 L10 5 H17 L20 10 V25 H7 Z" fill="#FFFFFF" stroke="#9DB3BF" />
      <path d="M7 14 H20 V20 H7 Z" fill="#3B82C4" />
      <rect x="10" y="2" width="7" height="3" rx="1" fill="#3B82C4" />
    </>
  ),
  SALM: (
    <>
      <path d="M3 17 C5 7 16 4 23 9 C24 16 17 23 8 22 C5 22 3 20 3 17 Z" fill="#F58A6B" />
      <path d="M8 21 C10 16 10 12 9 9 M13 21 C15 16 15 11 14 7 M18 19 C20 15 20 11 19 7" stroke="#FFD3C4" strokeWidth="1.5" fill="none" />
    </>
  ),
  SOUR: (
    <>
      <path d="M2 17 C2 9 8 6 13 6 S24 9 24 17 C24 22 20 23 13 23 S2 22 2 17 Z" fill="#B97A3C" />
      <path d="M8 9 L11 16 M13 8 L16 15 M18 9 L20 14" stroke="#F0D4A2" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  SPIN: (
    <>
      <path d="M13 25 C3 19 4 9 9 3 C14 9 15 17 13 25 Z" fill="#2F8F46" />
      <path d="M13 25 C13 17 17 9 23 8 C24 16 20 22 13 25 Z" fill="#47AE5C" />
      <path d="M13 25 C11 18 10 12 9 8" stroke="#BFE6C5" fill="none" />
    </>
  ),
  STRW: (
    <>
      <path d="M13 25 C5 20 2 13 5 8 C9 6 17 6 21 8 C24 13 21 20 13 25 Z" fill="#DC2B45" />
      <path d="M5 8 L9 4 L13 7 L17 4 L21 8 L13 11 Z" fill="#3F8F3B" />
      <path d="M9 14 v1 M13 17 v1 M17 14 v1 M11 20 v1 M15.5 20 v1" stroke="#FFE1A6" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  TOMA: (
    <>
      <circle cx="13" cy="15.5" r="9.5" fill="#E2472F" />
      <path d="M13 9 L8 6 M13 9 L18 6 M13 9 V3 M13 9 L9.5 11 M13 9 L16.5 11" stroke="#3F8F3B" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
}

export default function FoodGlyph({ sku }: { sku: string }) {
  return <>{GLYPH[sku.slice(0, 4)] ?? <circle cx="13" cy="14" r="9" fill="#9DB3BF" />}</>
}
