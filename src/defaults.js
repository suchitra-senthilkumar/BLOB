export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

// Starter shortcuts. Edit freely — "Reset to default" brings these back.
const STARTER = [
  {
    name: 'Development',
    items: [
      ['GitHub', 'https://github.com'],
      ['Stack Overflow', 'https://stackoverflow.com'],
      ['MDN Web Docs', 'https://developer.mozilla.org'],
      ['VS Code', '%LOCALAPPDATA%\\Programs\\Microsoft VS Code\\Code.exe', 'app', '💻'],
    ],
  },
  {
    name: 'AI & ML',
    items: [
      ['Claude', 'https://claude.ai'],
      ['Hugging Face', 'https://huggingface.co'],
      ['Kaggle', 'https://www.kaggle.com'],
      ['Google Colab', 'https://colab.research.google.com'],
    ],
  },
  {
    name: 'Study & Learning',
    items: [
      ['NPTEL', 'https://nptel.ac.in'],
      ['Coursera', 'https://www.coursera.org'],
      ['YouTube', 'https://www.youtube.com'],
      ['GeeksforGeeks', 'https://www.geeksforgeeks.org'],
    ],
  },
  {
    name: 'Design & Productivity',
    items: [
      ['Figma', 'https://www.figma.com'],
      ['Canva', 'https://www.canva.com'],
      ['Notion', 'https://www.notion.so'],
      ['Google Drive', 'https://drive.google.com'],
    ],
  },
]

export function defaultData() {
  const categories = []
  const shortcuts = []
  STARTER.forEach((cat, ci) => {
    const id = uid()
    categories.push({ id, name: cat.name, position: ci })
    cat.items.forEach(([name, target, kind = 'web', icon = ''], si) => {
      shortcuts.push({
        id: uid(),
        name,
        target,
        kind,
        icon,
        note: '',
        category_id: id,
        favorite: false,
        position: si,
        last_opened: null,
      })
    })
  })
  return { categories, shortcuts }
}
