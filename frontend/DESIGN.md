# Design system — ConsultaFácil

Referência visual e de comportamento da interface. Os **valores** vivem em
[`src/index.css`](src/index.css) (Tailwind v4, config por CSS); este
documento explica **por que** são esses valores e como usá-los.

Requisitos citados estão em [`../docs/requisitos.md`](../docs/requisitos.md).

---

## 1. Direção

**Clínico-clean, com confiança.** Fundo claro, azul como cor de marca,
borda antes de sombra, densidade média. Nada de webfont: o produto roda
offline e sem serviços externos — a pilha de fontes do sistema cobre
Windows, macOS/iOS e Linux.

Três compromissos que guiam as escolhas:

1. **Legibilidade em primeiro lugar.** A tela é usada o dia inteiro na
   recepção, em computador, e precisa continuar utilizável em tablet e
   celular (RNF-001).
2. **A cor comunica estado, não decora.** Azul = marca e ação. Verde,
   âmbar e vermelho existem porque o sistema tem três estados de
   agendamento (`agendado`, `concluído`, `cancelado`) e mensagens de
   erro/conflicto.
3. **Movimento só como feedback.** 120–180 ms, sempre ligado a uma
   mudança de estado — nunca animação decorativa.

---

## 2. Cor

### 2.1 Superfícies e texto (prefira estes nomes)

| Token | Hex | Uso |
| --- | --- | --- |
| `canvas` | `#F6F8FB` | fundo da página |
| `surface` | `#FFFFFF` | cards, campos, cabeçalho, toasts |
| `ink` | `#16202E` | texto principal, títulos |
| `muted` | `#57677D` | texto secundário, dicas, rótulo de rodapé |
| `line` | `#E3E8EF` | divisória decorativa (borda de card) |
| `line-control` | `#7587A3` | borda de **campo e botão** — precisa de 3:1 |

`line` e `line-control` têm funções diferentes e não são
intercambiáveis: a primeira separa conteúdo (decorativa), a segunda
delimita um controle (WCAG 1.4.11).

### 2.2 Marca

Rampa `brand-50 … brand-950`, matiz 217. Âncora e cores de ação:

| Papel | Token | Hex |
| --- | --- | --- |
| Ação — repouso | `brand-600` | `#1A5AB0` |
| Ação — hover | `brand-700` | `#164692` |
| Ação — ativo | `brand-800` | `#133976` |
| Faixa suave / fundo de destaque | `brand-50` | `#F0F4F9` |
| Seleção de texto | `brand-100` | `#E0E8F5` |

`brand-500` **não é cor de ação** — serve a acento gráfico. Usá-la como
botão cria duas cores de marca em competição.

### 2.3 Semânticas

| Token | Função no produto | Âncora |
| --- | --- | --- |
| `success` | agendamento concluído, operação confirmada | `#157347` |
| `warning` | pendência, atenção (ex.: telefone duplicado) | `#B45309` |
| `danger` | cancelado, erro, ação destrutiva | `#B42318` |

**Regra de uso:** texto colorido em fundo branco usa a faixa **-600**;
fundo tint usa **-50** com texto **-700**. Nunca inverta para -500 com
texto branco — nas três rampas semânticas isso reprova em contraste
(success 3,22:1 · warning 2,69:1 · danger 4,33:1).

### 2.4 Contraste medido

Valores calculados sobre os tokens reais de `index.css`. Texto exige
4,5:1; elemento não-texto (borda de controle, anel de foco, ponto de
status) exige 3:1.

| Par | Contraste | Exigência |
| --- | --- | --- |
| `ink` / `surface` | 16,4:1 | 4,5 ✅ |
| `ink` / `canvas` | 15,42:1 | 4,5 ✅ |
| `muted` / `surface` | 5,77:1 | 4,5 ✅ |
| `muted` / `canvas` | 5,42:1 | 4,5 ✅ |
| `brand-600` / `surface` | 6,7:1 | 4,5 ✅ |
| `brand-600` / `canvas` | 6,3:1 | 4,5 ✅ |
| branco / `brand-600` (botão) | 6,7:1 | 4,5 ✅ |
| branco / `brand-700` (hover) | 9,03:1 | 4,5 ✅ |
| `danger-600` / `surface` (erro) | 6,57:1 | 4,5 ✅ |
| `success-600` / `surface` | 5,87:1 | 4,5 ✅ |
| `warning-600` / `surface` | 5,02:1 | 4,5 ✅ |
| `line-control` / `surface` (campo) | 3,65:1 | 3,0 ✅ |
| `line-control` / `canvas` | 3,43:1 | 3,0 ✅ |
| `brand-600` / `canvas` (anel de foco) | 6,3:1 | 3,0 ✅ |
| badge `neutral` (`-700`/`-100`) | 7,3:1 | 4,5 ✅ |
| badge `info` (`brand-700`/`brand-50`) | 8,18:1 | 4,5 ✅ |
| badge `success` | 7,39:1 | 4,5 ✅ |
| badge `warning` | 5,66:1 | 4,5 ✅ |
| badge `danger` | 7,33:1 | 4,5 ✅ |

As cinco rampas foram verificadas monotônicas (nenhuma inversão de
luminância entre degraus consecutivos).

---

## 3. Tipografia

Pilha sem webfont:

```
ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
"Helvetica Neue", Arial, "Noto Sans", sans-serif
```

Escala com entrelinha explícita (12 → 36):

| Token | Tamanho/linha | Uso corrente |
| --- | --- | --- |
| `text-xs` | 12/16 | dica de campo, rodapé, papel do usuário |
| `text-sm` | 14/20 | texto de botão, corpo secundário, rótulo de campo |
| `text-base` | 16/24 | corpo de texto e valor digitado |
| `text-lg` | 18/28 | subtítulo de seção |
| `text-xl` | 20/28 | título de card e da tela de login |
| `text-2xl` | 24/32 | título da página autenticada |
| `text-3xl` | 30/40 | destaque (uso livre) |
| `text-4xl` | 36/40 | destaque (uso livre) |

- **Títulos** (`h1…h6`) nascem em peso 600 — o `@layer base` devolve o
  peso que o Preflight zera.
- **Números em coluna:** datas `dd/mm/aaaa` e horários 24h usam
  `tabular-nums` (RNF-003, RNF-004) para alinhar na vertical:
  `<time className="tabular-nums">07/01/2030</time>`.

---

## 4. Espaçamento, raios e elevação

- **Espaçamento:** escala do Tailwind, base 4 px (`p-4` = 16 px).
- **Raios:**

  | Classe | Valor | Uso |
  | --- | --- | --- |
  | `rounded-md` | 6 px | botão de fechar, controles pequenos |
  | `rounded-lg` | 8 px | botões, campos, toasts |
  | `rounded-xl` | 12 px | cards |
  | `rounded-full` | — | badges |

- **Elevação — exatamente dois níveis:**

  | Token | Quando |
  | --- | --- |
  | `shadow-card` | card em repouso sobre o canvas |
  | `shadow-raised` | conteúdo temporário (toast, menu, modal) |

  A **borda separa**; a sombra só dá profundidade. Um card não usa as
  duas coisas para "grudar" — borda em repouso, sombra só quando flutua.

---

## 5. Movimento

| Token | Valor | Uso |
| --- | --- | --- |
| `duration-fast` | 120 ms | hover, foco, troca de cor |
| `duration-base` | 180 ms | entrada/saída de toast |
| `ease-soft` | `cubic-bezier(0.16, 1, 0.3, 1)` | aceleração suave, sem "salto" |

Uso: `transition-colors duration-(--duration-fast) ease-soft`.

Em `prefers-reduced-motion: reduce` **tudo é desligado**, com uma
exceção: elementos com a classe `motion-functional` mantêm a animação.
Carregamento é sinal de estado, não decoração — congelar o spinner
deixaria o usuário sem resposta visual. `Spinner` já carrega a classe.

---

## 6. Componentes

Todos em `src/components/ui/`. Texto sempre em pt-BR (RF-092).

### `Button`

| Prop | Valores | Padrão |
| --- | --- | --- |
| `variant` | `primary` · `secondary` · `ghost` · `danger` | `primary` |
| `size` | `sm` (36 px) · `md` (44 px) | `md` |
| `loading` | `boolean` | `false` |
| `iconStart` / `iconEnd` | nó React | — |

- `type` padrão é `button` — nada dispara `submit` por acidente.
- `loading` mostra o spinner, marca `aria-busy` e usa `aria-disabled`
  (não `disabled`) para **não perder o foco do teclado** durante o envio;
  o `onClick` faz o bloqueio de reenvio (RNF-012).
- `danger` é para ação destrutiva. Não existe confirmação "perigosa"
  só com cor: ações destrutivas também pedem confirmação explícita.

### `TextField`

| Prop | Uso |
| --- | --- |
| `label` | rótulo **sempre visível**, associado por `htmlFor` |
| `hint` | dica permanente abaixo do campo |
| `error` | mensagem de erro; assume o `aria-describedby` |
| `required` | exige o campo e desenha o `*` (oculto para leitor de tela) |
| `className` | bloco externo (label + campo + mensagens) |
| `inputClassName` | apenas o `<input>` |

Campo com 44 px de altura. A validação local é ergonomia — a regra mora
no backend (RF-060, RF-098).

### `Select`

Mesma moldura do `TextField` (rótulo visível, `hint`/`error`, 44 px) para
escolher entre poucas opções fixas — papel de usuário, duração.

- `options` recebe `{ value, label }` na ordem de exibição. Os rótulos de
  papel saem de `ROLE_LABELS`, para não haver dois vocabulários.
- A seta é desenhada pelo componente (`appearance-none` + SVG): o
  `<select>` mantém borda, raio e cor do sistema em vez da aparência
  nativa da plataforma.
- Papel começa vazio, não no primeiro item: escolher é uma decisão, não
  um acidente de Enter.

### `Card`

Superfície de conteúdo: `rounded-xl border border-line bg-surface
shadow-card`. Use `className` para o espaçamento interno (`p-6`).

### `Badge`

`tone`: `neutral` · `info` · `success` · `warning` · `danger`. Bolinha +
rótulo, `rounded-full`. Mapeia para os estados do sistema:
`info` = agendado, `success` = concluído, `danger` = cancelado.

### `Table`

Lista tabular com cabeçalho (`TableHeader` + `TableHeaderCell`) e
linhas (`TableCell`, `emphasis` na primeira coluna). Em tela estreita
rola horizontalmente em vez de espremer as colunas (RNF-001). Não usa
sombra — a borda separa.

### `Spinner`

`size` `sm` | `md`. Sem `label` fica oculto para leitor de tela (o
elemento pai comunica o estado); com `label` vira `role="status"`.

### `Toast` + `ToastStack` + `useToasts`

Mensagens temporárias de resultado (RF-095, RNF-015). Não há central de
notificações — esta pilha é o destino único delas.

```ts
const { toasts, notify, dismiss } = useToasts()
notify('success', 'Agendamento criado.')
notify('danger', toUserMessage(error))
```

Renderize `<ToastStack toasts={toasts} onDismiss={dismiss} />` uma única
vez, na raiz da aplicação, para a mensagem sobreviver à troca de tela.
Duração: sucesso 4 s, neutro 6 s, erro 9 s. Máximo de três na tela.

### `Brand`

`size` `sm` | `md` | `lg`. Wordmark tipográfico: "Consulta" em `ink` e
"Fácil" em `brand-600`. Não existe símbolo — não crie um sem aprovação.

### Navegação (`AppShell`)

Cabeçalho fixo no topo do pós-login: marca à esquerda, itens de seção,
identificação do usuário e `Sair` à direita.

- Item atual: fundo `brand-50`, texto `brand-700` e `aria-current="page"`.
  Item oculto: `text-muted`, hover `neutral-50`/`ink`.
- Os itens aparecem conforme o papel (RF-004): profissionais não veem
  "Pacientes" (RF-037) e só o administrador vê "Usuários" (RF-003).
  Esconder o item é conforto — a autorização é sempre do servidor.
- "Profissionais" é oferecido a todo papel, porque a lista é aberta a
  qualquer sessão autenticada; já **os botões de manutenção dentro da
  tela** aparecem só para administrador (RF-017/RF-018). A mesma regra
  vale em duas escalas: o item de navegação e as ações da linha.
- "Senha" é oferecido a todo papel (RF-015) e fica na navegação, não no
  cabeçalho: em 360 px o grupo da direita já tem nome, papel e saída.
- Em telas estreitas o cabeçalho quebra linha sem esconder nada.

### Ações em linha de tabela

Quando a ação mora numa lista, a confirmação destrutiva **expande a
própria linha** em vez de abrir um cartão: o gatilho mantém
`aria-expanded`/`aria-controls` e o painel aparece numa célula que ocupa
todas as colunas (`colSpan`). Nada sai da tela, o foco fica onde estava
e não há modal.

- Gatilho sempre `secondary` com `aria-label` contendo o nome do
  registro — quem navega por lista de botões ouve a qual pessoa a ação
  se refere. A cor `danger` só aparece no botão que confirma.
- Não destrutivo (reativar) é um clique; destrutivo (desativar, que
  encerra sessões ou depende da agenda) abre o painel.
- Falha da ação vira banner `role="alert"` acima da lista e o painel
  continua aberto: a nova tentativa é o mesmo botão.
- `409` na ativação tem duas causas possíveis: versão velha e
  agendamentos futuros (RF-024). Em ambas o servidor traz a frase, com
  a contagem quando houver, e a **lista recarrega em seguida** — é ela
  que carrega a `version` da próxima tentativa, e reenviar a velha
  falharia igual. O painel não fecha: o contexto continua visível.

### Agenda do dia

Tela inicial do pós-login (`Agenda`, todo papel): um dia por vez, no
**fuso da clínica**, com a lista vinda do servidor já ordenada pelo
início.

- **Alinhamento na barra de ferramentas.** Todos os campos da linha
  ficam **sem `hint`** — rótulo + controle de 44 px — para que
  `items-end` alinhe a linha de base dos controles e dos botões. Um
  `hint` só em um campo aumenta o bloco e desalinha a linha inteira:
  quando houver `hint`, use `items-center` (é o caso da barra de
  busca de pacientes e profissionais). No cabeçalho de título +
  botão, sempre `items-center`.
- **Filtros são repasse ao servidor** (RF-069, RF-070): dia, situação,
  profissional e pesquisa viajam em `GET /appointments`; nada é
  filtrado só na interface.
- **O profissional não recebe o filtro de profissional** (RF-067): o
  servidor já devolve só a agenda própria, e oferecer a escolha seria
  prometer uma visão que não existe. O campo fica desabilitado até as
  opções chegarem — mesma regra do select de conta do cadastro de
  profissionais.
- **Situação em `Badge`:** `scheduled` → `info` "Agendado",
  `completed` → `success` "Concluído", `cancelled` → `danger`
  "Cancelado".
- **Ações por papel** (esconder é conforto — quem recusa é o
  servidor): cancelar é de administração e recepção (RF-072, RF-073);
  concluir é de administração e do próprio profissional (RF-081,
  RF-082). Os dois estados terminais são sem volta (RF-078), então
  **ambos pedem confirmação** — não só o destrutivo.
- **Depois do sucesso a lista recarrega** com os mesmos filtros: é o
  servidor que diz o que continua pertencendo ao recorte (um
  agendamento concluído sai da lista filtrada por "Agendados"). Falha
  mantém o painel aberto e a frase no banner `role="alert"`.
- **Identificador no painel de confirmação** (RF-063): quem confirma
  cancelamento ou conclusão vê o `id` cru do registro, em `muted`
  pequeno. É o identificador interno, sem código formatado (RF-064).

### Criação de agendamento

Sub-vista da agenda (`AppointmentForm`), aberta pelo botão **Novo
agendamento** no cabeçalho — só para administração e recepção
(RF-050); o servidor recusa os demais papéis com `403` mesmo assim.

- **O horário é escolha, não texto.** O select oferece os slots
  calculados (RF-053): disponibilidade recorrente do dia da semana,
  menos bloqueios e agendamentos `scheduled` do dia, com passo igual à
  duração padrão do profissional e sem início no passado (RF-055).
  Tudo é recalculado e validado pelo servidor na criação (RF-060) — a
  frase de `409`/`400` dele, já em pt-BR, é a exceção, não o caminho.
- **Trocou profissional ou data, some a escolha de horário**: listado
  numa lista que mudou, o horário deixa de ser escolha do usuário.
  Enquanto a lista carrega ou falha, o select fica desabilitado com
  `hint` dizendo o motivo — nunca uma opção que não existe.
- **Dados auxiliares chegam juntos**: pacientes ativos e profissionais
  ativos (filtro `isActive` no servidor, RF-056/RF-057) são carregados
  numa só requisição conjunta; a falha de qualquer um bloqueia o envio
  com um banner `role="alert"` e `Tentar novamente`.
- **A escolha do paciente é um combobox com pesquisa embutida**
  (`PatientCombobox`): o próprio campo é a busca — ao focar, a lista de
  ativos aparece; digitar filtra na hora por nome ou telefone; clicar
  ou Enter escolhe. Não existe mais o par "pesquisar num campo, abrir
  outro para ver o resultado". ARIA de combobox (setas, Enter, Escape)
  e o telefone como linha secundária distinguem nomes repetidos;
  editar o texto desfaz a escolha e a validação cobra de novo.
- **Cabeçalho título + botão em `items-center`** (§6). Validação local
  em pt-BR com foco no primeiro campo com erro; a falha do envio
  preserva todos os valores e a frase do servidor vai ao banner.
- **Sucesso reabre a agenda no dia do novo agendamento e sem
  filtros** (`Agendamento criado.`): com filtro de situação ou de
  profissional o registro poderia nascer escondido, e a mensagem não
  teria o que apontar.

### Disponibilidade e bloqueios

Tela própria (`AvailabilityPage`), item **Disponibilidade** na
navegação após "Profissionais" — oferecida a todos os papéis
(RF-041 a RF-043); o servidor é quem separa o que cada um lê e
escreve, e a recepção vê a tela sem ações.

- **Quem é configurado vem do papel.** Administração e recepção
  escolhem o profissional num seletor (lista completa do servidor,
  sem filtro `isActive` — o servidor continua recusando o inativo);
  o profissional não vê seletor nenhum: a página acha o **próprio**
  registro pelo `userId` da sessão e, se a conta não estiver
  vinculada, mostra a frase neutra explicando o pedido ao
  administrador. Nunca há seletor convidando o profissional a abrir a
  disponibilidade alheia — o servidor responderia `403` (RF-042).
- **Duas listas, uma tela**: períodos recorrentes (dia da semana +
  `HH:mm`) e bloqueios pontuais (data + horário local), cada uma com
  seu estado vazio explicando a consequência de não ter nada.
  Trocar o profissional zera a seleção e a expansão de linha.
- **Status por lista** (`idle|loading|ready|error`): na troca de
  profissional o carregamento é completo — nunca fica na tela o dado
  do profissional anterior sob o nome do novo. Falha guarda
  `data: null` e oferece `Tentar novamente` + `Sair` (§6).
- **Bloqueio é de um só dia na UI.** O servidor aceita um instante
  que atravesse a meia-noite, mas o formulário pede data + horários
  do mesmo dia e a dica do campo final diz: `Depois da meia-noite,
  faça outro bloqueio.` — aceitar `fim < início` viraria amanhã ou
  erro de digitação, e a interface não escolhe por você.
- **Escrita com os padrões da casa**: sub-vista com foco voltando ao
  título, validação local pt-BR com foco no primeiro campo
  (`type="time"`/`type="date"`, comparação lexicográfica de `HH:mm`),
  frase do servidor no banner, `409` na edição com `Recarregar dados
  do servidor` (renova a `version` e substitui o digitado; se o
  registro sumiu, a lista reassume com aviso). Sucesso volta ao
  título com `notify` — `Período criado.`, `Período atualizado.`,
  `Bloqueio criado.`, `Bloqueio atualizado.`
- **Exclusão**: confirmação inline na própria linha (mesmo padrão do
  `ProfessionalRow`), com o dia/horário no rótulo do botão. `409`
  (versão velha, sobreposição ou agendamento afetado — RF-047) e
  `404` recarregam a lista e mostram a frase: a recarga é o que
  traz a `version` da próxima tentativa. Nada de mensagem de
  sucesso sem o `204` do servidor (RF-098).

### Confirmação destrutiva e conflito de versão

Dois padrões que se repetem em toda tela com mutação:

- **Confirmação inline.** Ação destrutiva (inativar, cancelar) não
  acontece no primeiro toque: o botão abre um painel com a consequência
  escrita e dois caminhos (`Confirmar…` em `danger` e um escape em
  `ghost`). O gatilho fica montado com `aria-expanded` e
  `aria-controls` — o foco não se perde e o teclado segue direto para os
  botões. Não é modal: o contexto da tela continua visível.
- **Conflito `409`.** A frase vem do servidor, já em pt-BR, e diz o que
  falta fazer. A interface acrescenta o meio: `Recarregar dados do
  servidor` (traz a `version` nova e, no formulário, substitui o que foi
  digitado). Sem esse passo toda nova tentativa falharia com a mesma
  versão velha. Enquanto houver conflito, não há mensagem de sucesso.

### Senha

Alteração da própria senha (`PasswordPage`, RF-015) — o `BlockedPage`
usa o mesmo formulário, só muda o rótulo do envio.

- O card ocupa a largura do conteúdo, como as listas. O formulário fica
  numa coluna de leitura de 28 rem à esquerda, em vez de esticar os
  campos por toda a tela.
- À direita, separado por uma divisória só no `lg`, um painel curto
  explica o desenho do formulário: a senha atual confirma a identidade,
  a repetição existe porque não há recuperação por e-mail (RF-016) e a
  sessão continua ativa depois da troca. Em telas estreitas o painel
  desce para baixo do formulário.
- O envio é `primary` e ocupa a largura da coluna do formulário.

---

## 7. Acessibilidade (RNF-007)

1. **Foco sempre visível.** `:focus-visible` global usa `brand-600` com
   deslocamento de 2 px. Sobrescreva no elemento, nunca remova.
2. **Rótulo visível sempre.** Nunca use placeholder como único rótulo.
3. **Campo identificado:** `label`, `aria-invalid` e `aria-describedby`
   são ligados pelo componente — passe `error` e ele cuida do resto.
4. **Alvo de toque:** 44 px (`h-11`) em botão e campo (`md`).
5. **Navegação por teclado:** ordem de tabulação segue a ordem visual;
   nada de `tabindex` manual.
6. **Movimento:** respeite `prefers-reduced-motion` (item 5).
7. **Erros:** anunciam por `aria-live`/`role="alert"` e permanecem na
   tela até o usuário agir.

---

## 8. Voz e cópia

| Regra | Referência |
| --- | --- |
| Tudo em português do Brasil, inclusive erros | RF-092 |
| Mensagem compreensível, sem detalhe técnico interno | RF-096, RNF-008 |
| Nunca apresentar operação como concluída sem o servidor | RF-098, RNF-010 |
| Falha de comunicação diz que **não foi confirmada** e deixa tentar de novo | RF-097, RF-099 |
| Datas `dd/mm/aaaa`, horário 24h, fuso `America/Sao_Paulo` | RNF-003 a RNF-005 |
| Listas paginadas em 20 registros | RNF-014 |

Modelos de frase do sistema:

- Confirmação: `Agendamento criado.`
- Credenciais: `Credenciais inválidas.`
- Sem conexão: `Não foi possível confirmar a operação. Verifique a conexão
  com o servidor e tente novamente.`
- Permissão: `Você não tem permissão para realizar esta operação.`

Os textos vêm prontos de `src/lib/api.ts` (`ApiError.messages`,
`toUserMessage`) — a tela exibe, não reescreve.

Datas e horários vêm de `src/lib/time.ts`, que formata no fuso da
clínica (o mesmo que o servidor usa para filtrar a agenda). Não chame
`toLocaleString` direto na tela: quem abrir a página fora do fuso veria
outro dia.

---

## 9. Checklist ao montar uma tela

- [ ] Fundo `canvas`, superfície `surface`, texto `ink`/`muted`
- [ ] Ação principal única em `Button` `primary`; secundária em `secondary`
- [ ] Todo campo com `TextField` ou `Select` (rótulo visível + `error`)
- [ ] Datas e horários com `tabular-nums`
- [ ] Botões na mesma linha de campos alinhados aos controles:
  `items-end` quando nenhum campo tem `hint`, `items-center` quando
  há `hint` ou é título + botão (ver §6, "Agenda do dia")
- [ ] Estados: vazio, carregando, erro do servidor, sucesso
- [ ] Erro exibido com `toUserMessage`, sem texto escrito à mão na tela
- [ ] Confirmação chegou do servidor antes de qualquer mensagem de sucesso
- [ ] Contraste conferido se aparecer cor nova (4,5:1 texto / 3:1 controle)
- [ ] Funciona em 360 px de largura (RNF-001)

## 10. O que ainda não existe

- Logo/símbolo — só o wordmark tipográfico, aprovado nesta forma.
- Tema escuro — o sistema é claro (`color-scheme: light`).
- Modal de confirmação: nenhuma tela usa — toda confirmação é inline
  (ver §6). Filtros, busca e estados vazios já existem em pacientes,
  profissionais e agenda; replique o mesmo desenho nas próximas listas.
- Recuperação de senha por e-mail — fora do MVP por decisão de escopo
  (RF-016). A única via é a redefinição por um administrador, que é
  por isso que a troca de senha confirma a nova antes de enviar.
- Edição de uma conta (nome, e-mail, papel): a API não tem rota de
  atualização — só criar, ativar/desativar e redefinir senha. Não crie
  um botão "Editar" que não tem onde parar.
- Pesquisa e paginação de contas: `GET /users` devolve um array simples
  ordenado pelo servidor. Se o volume crescer, a paginação entra no
  servidor (RNF-014) — não como filtro só de interface.
- Vínculo conta ↔ registro profissional: acontece **apenas** no
  `POST /professionals`, e o `PATCH` do profissional não aceita `userId`.
  Trocar a conta de um profissional depois do cadastro não existe —
  quem precisar inativa o registro e cadastra outro com a conta certa.
  Por isso o formulário de cadastro é o único lugar com o campo, ele
  exige escolha explícita (inclusive "Sem conta de acesso") e só
  libera o envio quando as opções chegaram do servidor — as contas com
  papel `professional` precisam existir antes, e a própria tela aponta
  para "Usuários" quando não há nenhuma.
- Filtro de situação nas listas: a API de profissionais aceita
  `isActive`, a interface não oferece — entra quando uma tela precisar.
  Não é filtro só de interface, é repasse do parâmetro ao servidor.
  (Na agenda o filtro de situação **existe** e é repasse: `status` em
  `GET /appointments`.)
- Remarcação de agendamentos: **criar já existe** (a criação cobre
  RF-050 a RF-064), mas remarcar continua sendo cancelar e criar de
  novo (RF-079) — não há edição de agendamento na API, e a tela não
  deve oferecer um botão "Editar" que não tem onde parar.
- Disponibilidade e bloqueios por interface: **já existe** (tela
  `Disponibilidade`, RF-039 a RF-049). O que falta é fora do MVP —
  por exemplo, o servidor aceita bloqueio que atravessa a meia-noite
  e a interface não oferece (§6, "Disponibilidade e bloqueios").
- Visão de semana ou mês: o requisito é a consulta por dia (RF-065 a
  RF-071); uma grade semanal entra se a clínica pedir.
- Identificador **numérico** do agendamento (RF-063): o backend usa
  UUID (`PrimaryColumn('uuid')`), decisão já entregue e fora do
  alcance do frontend. A interface exibe o valor cru que a API devolve
  — sem inventar um código formatado (RF-064). Se o requisito precisar
  de número de verdade, é o backend que muda.
