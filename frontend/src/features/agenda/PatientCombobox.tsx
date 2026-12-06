import {
  useEffect,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react'
import { cx } from '../../lib/cx'
import { formatPhone, type Patient } from '../../lib/patients'

interface PatientComboboxProps {
  /** Pacientes ativos carregados do servidor (RF-056, RF-057). */
  patients: Patient[]
  /** Paciente escolhido; vazio enquanto nada foi selecionado. */
  value: string
  onChange: (patientId: string) => void
  /** Lista ainda carregando: o campo fica desabilitado e avisa. */
  loading?: boolean
  /** Lista indisponível (falha de carregamento): bloqueia a escolha. */
  disabled?: boolean
  /** Mensagem de erro. Ao aparecer, substitui o anúncio do hint no
   *  `aria-describedby`, porque é o que o usuário precisa ouvir. */
  error?: string
  /** Placeholder próprio para o estado de indisponibilidade. */
  placeholder?: string
  /** Ref do `<input>` para o foco no primeiro campo com erro. */
  inputRef?: Ref<HTMLInputElement>
  autoFocus?: boolean
  className?: string
  required?: boolean
}

/**
 * Escolha de paciente com pesquisa embutida (RF-050, RF-057).
 *
 * Substitui o par "campo de pesquisa + select": aqui o próprio campo
 * de escolha é a pesquisa. Ao focar, a lista de pacientes ativos já
 * aparece; digitar filtra na hora, por nome ou telefone. Clicar (ou
 * Enter) escolhe e fecha. Sem passo intermediário de "abrir a lista
 * para ver o resultado da busca".
 *
 * Acessibilidade (RNF-007): padrão ARIA de combobox — `role="combobox"`
 * no input, `aria-expanded`/`aria-controls`/`aria-activedescendant`,
 * `listbox` com `option` e `aria-selected`; setas navegam, Enter
 * escolhe, Escape fecha. O telefone aparece como linha secundária de
 * cada opção (nomes repetidos continuam distinguíveis).
 */
export function PatientCombobox({
  patients,
  value,
  onChange,
  loading = false,
  disabled = false,
  error,
  placeholder,
  inputRef,
  autoFocus,
  className,
  required,
}: PatientComboboxProps) {
  const id = useId()
  const listboxId = `${id}-listbox`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = error ? errorId : hintId

  /** Texto do campo. É a pesquisa; a escolha vive em `value`. */
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const selected = patients.find((patient) => patient.id === value) ?? null

  const needle = query.trim().toLowerCase()
  const digits = needle.replace(/\D/g, '')
  const matches = useMemo(() => {
    if (needle === '') {
      return patients
    }
    return patients.filter(
      (patient) =>
        patient.fullName.toLowerCase().includes(needle) ||
        (digits.length > 0 && patient.phone.includes(digits)),
    )
  }, [patients, needle, digits])

  const unavailable = disabled || loading
  const hint = selected
    ? `Telefone: ${formatPhone(selected.phone)}.`
    : 'Digite para filtrar por nome ou telefone.'
  /** O que aparece no campo: o texto digitado ou o nome da escolha
   *  atual (quando o texto foi limpo sem desfazer a escolha). */
  const inputValue =
    selected && query === '' ? selected.fullName : query

  /** Mantém a opção ativa visível na lista que rola. */
  useEffect(() => {
    if (activeIndex < 0) {
      return
    }
    document
      .getElementById(`${id}-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, id])

  function select(patient: Patient) {
    onChange(patient.id)
    setQuery(patient.fullName)
    setOpen(false)
    setActiveIndex(-1)
  }

  function handleChange(text: string) {
    setQuery(text)
    setOpen(true)
    setActiveIndex(-1)
    // Editar o texto desfaz a escolha anterior: o que vale é o que
    // está à vista, e a validação cobra a nova seleção se preciso.
    if (value !== '' && text !== selected?.fullName) {
      onChange('')
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(matches.length > 0 ? 0 : -1)
        return
      }
      setActiveIndex((index) =>
        Math.min(index + 1, matches.length - 1),
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(matches.length - 1)
        return
      }
      setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      if (!open) {
        return
      }
      // Enter escolhe a opção ativa; sem opção ativa, a primeira da
      // lista — digitar um nome e confirmar não deve submeter o
      // formulário com o paciente em branco.
      const target = matches[activeIndex] ?? matches[0]
      if (target) {
        event.preventDefault()
        select(target)
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        setOpen(false)
        setActiveIndex(-1)
      }
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        Paciente
        {required ? (
          <span aria-hidden="true" className="ml-1 text-danger-600">
            *
          </span>
        ) : null}
      </label>

      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeIndex >= 0
              ? `${id}-option-${activeIndex}`
              : undefined
          }
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-required={required}
          autoComplete="off"
          spellCheck={false}
          maxLength={150}
          autoFocus={autoFocus}
          required={required}
          disabled={unavailable}
          value={inputValue}
          placeholder={
            loading
              ? 'Carregando pacientes…'
              : (placeholder ?? 'Pesquise por nome ou telefone')
          }
          onChange={(event) => handleChange(event.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setOpen(false)
            setActiveIndex(-1)
          }}
          onKeyDown={handleKeyDown}
          className={cx(
            'h-11 w-full rounded-lg border bg-surface px-3 text-base text-ink',
            'placeholder:text-muted',
            'transition-colors duration-(--duration-fast) ease-soft',
            'focus:border-brand-600',
            error
              ? 'border-danger-600'
              : 'border-line-control hover:border-neutral-600',
            'disabled:cursor-not-allowed disabled:bg-neutral-50',
          )}
        />

        {open && !unavailable ? (
          <div
            id={listboxId}
            className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
          >
            {matches.length === 0 ? (
              <p role="status" className="px-3 py-2.5 text-sm text-muted">
                Nenhum paciente ativo encontrado.
              </p>
            ) : (
              <ul
                role="listbox"
                aria-label="Pacientes"
                className="max-h-64 overflow-y-auto py-1"
              >
                {matches.map((patient, index) => (
                  <li
                    key={patient.id}
                    id={`${id}-option-${index}`}
                    role="option"
                    aria-selected={patient.id === value}
                    className={cx(
                      'flex cursor-pointer flex-col gap-0.5 px-3 py-2',
                      index === activeIndex
                        ? 'bg-brand-50'
                        : 'bg-surface',
                    )}
                    // `mousedown` cancelado mantém o foco no campo até o
                    // clique concluir a escolha; sem isso o `blur`
                    // fecharia a lista antes do `click`.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => select(patient)}
                  >
                    <span className="text-sm font-medium text-ink">
                      {patient.fullName}
                    </span>
                    <span className="text-xs text-muted">
                      {formatPhone(patient.phone)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      <p id={hintId} className="text-xs text-muted">
        {hint}
      </p>

      {error ? (
        <p id={errorId} aria-live="polite" className="text-xs text-danger-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}
