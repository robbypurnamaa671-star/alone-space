import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { EnergyPicker, MoodPicker } from '../../components/bits'
import { Button, Chip, FieldError, Page, Section, TextArea } from '../../components/ui'
import { INFLUENCE_LABEL } from '../../content/labels'
import { saveMood } from '../../services/store'
import { toast } from '../../services/toast'
import { INFLUENCES, MOODS, type Influence, type Mood } from '../../types/models'

export default function MoodCheckIn() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const pre = params.get('mood') as Mood | null
  const [mood, setMood] = useState<Mood | null>(pre && MOODS.includes(pre) ? pre : null)
  const [energy, setEnergy] = useState<number | null>(null)
  const [inf, setInf] = useState<Influence[]>([])
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const save = async () => {
    if (!mood) return setErr('Choose the mood that fits best.')
    const rec = await saveMood({ mood, energy, influences: inf, note: note.trim() })
    if (rec) {
      toast('Check-in saved. Thank you for noticing.')
      nav(-1)
    }
  }
  return (
    <Page title="Check in" back>
      <Section title="I feel…">
        <MoodPicker value={mood} onChange={(m) => { setMood(m); setErr('') }} />
        <FieldError msg={err} />
      </Section>
      <Section title="Energy (optional)">
        <EnergyPicker value={energy} onChange={setEnergy} />
      </Section>
      <Section title="What might be influencing this? (optional)">
        <div className="flex flex-wrap gap-2">
          {INFLUENCES.map((i) => (
            <Chip key={i} active={inf.includes(i)} onClick={() => setInf(inf.includes(i) ? inf.filter((x) => x !== i) : [...inf, i])}>{INFLUENCE_LABEL[i]}</Chip>
          ))}
        </div>
      </Section>
      <Section title="A short note (optional)">
        <TextArea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything you want to remember about this moment" />
      </Section>
      <Button variant="primary" size="lg" className="w-full" onClick={save}>Save check-in</Button>
    </Page>
  )
}
