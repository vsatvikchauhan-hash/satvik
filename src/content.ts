export const EMAIL = 'kalaakruti27@gmail.com'
export const ENQUIRY_URL = `mailto:${EMAIL}?subject=${encodeURIComponent('REAL DIAMOND enquiry')}`

export type Principle = {
  id: 'vinay' | 'saiyam' | 'vaiyavach' | 'supatra' | 'shasan'
  name: string
  hindi: string
  colour: string
  hex: string
  meaning: string
}

export const PRINCIPLES: Principle[] = [
  { id: 'vinay', name: 'Vinay', hindi: 'विनय', colour: 'Blue', hex: '#2743b8', meaning: 'Humility, and respect for others.' },
  { id: 'saiyam', name: 'Saiyam', hindi: 'संयम', colour: 'White', hex: '#d9dbe6', meaning: 'Self-control and discipline.' },
  { id: 'vaiyavach', name: 'Vaiyavach', hindi: 'वैयावच्च', colour: 'Green', hex: '#1f6b3a', meaning: 'Selfless service.' },
  { id: 'supatra', name: 'Supatra Daan', hindi: 'सुपात्र दान', colour: 'Red', hex: '#b32a45', meaning: 'Giving to deserving recipients.' },
  { id: 'shasan', name: 'Shasan Raag', hindi: 'शासन राग', colour: 'Brown', hex: '#6b4630', meaning: 'Love and devotion towards Jain Shasan.' },
]

export const LEVELS = [
  { level: 1, name: 'Samyak Gyan', count: 40, img: '/assets/card-gyan.webp' },
  { level: 2, name: 'Samyak Darshan', count: 30, img: '/assets/card-darshan.webp' },
  { level: 3, name: 'Samyak Charitra', count: 20, img: '/assets/card-charitra.webp' },
] as const
