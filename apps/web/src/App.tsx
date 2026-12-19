import { useState } from 'react'

export default function App() {
  const [name, setName] = useState('')

  return (
    <main className="screen">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) console.log('Oyuncu:', name.trim())
        }}
      >
        <input
          autoFocus
          maxLength={16}
          placeholder="İsmin"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </form>
    </main>
  )
}
