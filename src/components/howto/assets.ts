import { PRINCIPLES } from '../../content'

export const JOKER = { id: 'joker', name: 'Gold joker' } as const
export const TOKENS = [...PRINCIPLES, JOKER]
export type TokenId = (typeof TOKENS)[number]['id']

export const tokenSrc = (id: TokenId) => `/assets/token-${id}.webp`
export const nameOf = (id: TokenId) => TOKENS.find((t) => t.id === id)!.name
