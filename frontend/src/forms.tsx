import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

export const DISTRICTS = "Bagerhat,Bandarban,Barguna,Barishal,Bhola,Bogura,Brahmanbaria,Chandpur,Chattogram,Chuadanga,Cox's Bazar,Cumilla,Dhaka,Dinajpur,Faridpur,Feni,Gaibandha,Gazipur,Gopalganj,Habiganj,Jamalpur,Jashore,Jhalokathi,Jhenaidah,Joypurhat,Khagrachari,Khulna,Kishoreganj,Kurigram,Kushtia,Lakshmipur,Lalmonirhat,Madaripur,Magura,Manikganj,Meherpur,Moulvibazar,Munshiganj,Mymensingh,Naogaon,Narail,Narayanganj,Narsingdi,Natore,Netrokona,Nilphamari,Noakhali,Pabna,Panchagarh,Patuakhali,Pirojpur,Rajbari,Rajshahi,Rangamati,Rangpur,Satkhira,Shariatpur,Sherpur,Sirajganj,Sunamganj,Sylhet,Tangail,Thakurgaon".split(',')

export const email = z.string().email('Enter a valid email address.')
export const password = z.string().min(8, 'Use at least 8 characters.')
export const required = z.string().trim().min(1, 'This field is required.')

type Field = { name: string; label: string; type?: string; options?: string[] }

export function Form({ schema, fields, submit, onSubmit, values }: {
  values?: Record<string, unknown>
  schema: z.ZodObject<z.ZodRawShape>; fields: Field[]; submit: string; onSubmit: (v: any) => Promise<string | void>
}) {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<any>({ resolver: zodResolver(schema), defaultValues: values })
  const uid = useId()
  const [msg, setMsg] = useState({ text: '', error: false })
  const send = handleSubmit(async all => {
    setMsg({ text: '', error: false })
    try {
      const done = await onSubmit(all)
      if (done) { setMsg({ text: done, error: false }); reset(values ? all : undefined) }
    } catch (e) { setMsg({ text: (e as Error).message, error: true }) }
  })
  return (
    <form onSubmit={send} noValidate>
      {fields.map(f => (
        <div className="field-group" key={f.name}>
          <label className="field-label" htmlFor={uid + f.name}>{f.label}</label>
          {f.options ? (
            <select className="field-input" id={uid + f.name} {...register(f.name)}>
              <option value="">Select</option>
              {f.options.map(o => <option key={o}>{o}</option>)}
            </select>
          ) : f.type === 'checkbox' ? <input type="checkbox" id={uid + f.name} {...register(f.name)} />
            : <input className="field-input" id={uid + f.name} type={f.type ?? 'text'} {...register(f.name)} />}
          {errors[f.name] && <p role="alert" className="report-message error">{String(errors[f.name]?.message)}</p>}
        </div>
      ))}
      <p role="status" className={`report-message ${msg.error ? 'error' : ''}`}>{msg.text}</p>
      <button className="btn btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : submit}</button>
    </form>
  )
}
