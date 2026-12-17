![NexoLumi CRM · 07Dev](cover.png)

**Português** · [English](README.en.md) &nbsp; / &nbsp; [Luís Felipe Carneiro](https://github.com/luisfecarneiro-dev/luisfecarneiro-dev) · [07Dev](https://07devpagerp.com.br) · [Produto](https://nexolumicrm.app.br)

# Como saber se a mensagem chegou?

Criei o NexoLumi para reunir conversas, contatos e oportunidades comerciais. Na caixa de entrada, a equipe precisa distinguir uma mensagem que o CRM registrou de outra que o destinatário já recebeu.

![A mensagem entra na fila. Após uma falha temporária, o provedor aceita a nova tentativa. A entrega aguarda confirmação.](flow-pt.gif)

[Ver sequência estática](flow-pt.png) · Ilustração com dados fictícios.

**Meu papel:** criador e desenvolvedor principal, responsável por desenho técnico, implementação full stack, integrações, evolução do produto, diagnósticos e documentação. O projeto é desenvolvido na 07Dev.

## Testes aprovados por área no relatório de outubro

![Testes aprovados por área no relatório de outubro](evidence-pt.png)

Em 11/10/2026, o relatório interno registrou **6.324 testes locais aprovados**, um ignorado e um pendente no frontend. A decisão daquele candidato foi **NO-GO para Stable**. CI, observação prolongada e piloto ainda estavam pendentes. Os números são históricos e não foram reproduzidos aqui.

[Fonte e metodologia](docs/06-quality-and-release.md)

## Como funciona

### Quem se comunica com o CRM

Visão de contexto inspirada no modelo C4. A equipe trabalha no CRM. Os provedores externos cuidam do transporte das mensagens e da cobrança.

```mermaid
flowchart TD
  U["Equipe comercial"] -->|Atende clientes| S["NexoLumi CRM"]
  S -->|Envia mensagens| P["WhatsApp"]
  P -->|Informa eventos| S
  S -->|Gerencia assinaturas| B["Stripe"]
  S -->|Solicita assistência| I["Serviço de IA opcional"]
```

<details>
<summary><strong>Da fila à entrega</strong></summary>

O CRM registra a intenção de envio antes de chamar o provedor. O aceite do provedor ainda deixa a entrega em aberto. O exemplo abaixo usa uma falha temporária conhecida.

```mermaid
sequenceDiagram
  participant A as Aplicação
  participant Q as Outbox
  participant W as Worker
  participant P as Provedor
  A->>Q: Persistir intenção
  Q-->>A: Na fila
  W->>Q: Reservar envio
  W->>P: Enviar
  alt Falha temporária confirmada
    P-->>W: Indisponível
    W->>Q: Agendar tentativa limitada
  else Aceite
    P-->>W: Aceito
    W->>Q: Registrar aceite
    P-->>A: Evento de entrega posterior
  end
```

</details>

<details>
<summary><strong>Como separar duas empresas</strong></summary>

A aplicação verifica a identidade e a permissão no workspace. As políticas de linha do PostgreSQL acrescentam uma segunda verificação. O desenho mostra a leitura de dados por um usuário comum.

```mermaid
flowchart TD
  A["Usuário do workspace A"] --> B{"Permissão no workspace?"}
  B -->|Não| C["Negar acesso"]
  B -->|Sim| D["Consulta com RLS"]
  D --> E["Linhas permitidas de A"]
  D -.-> F["Linhas de B ficam de fora"]
```

</details>

## Análise técnica completa

<details>
<summary>Contexto, arquitetura, decisões e evidências</summary>

### Visão geral

O **NexoLumi CRM** é um produto SaaS próprio voltado à gestão comercial e ao relacionamento com clientes. O escopo de desenvolvimento abrange workspaces, contatos, oportunidades, inbox de mensagens, integrações com WhatsApp, automações, recursos de IA, assinaturas e PWA.

**Meu papel:** criador e desenvolvedor principal, responsável por desenho técnico, implementação full stack, integrações, evolução do produto, diagnósticos e documentação. O projeto é desenvolvido na 07Dev.

**Status em 11/10/2026:** produto publicado e em preparação para a versão estável. O relatório interno de release registra testes locais e verificações importantes aprovados, mas **a decisão final para Stable é NO-GO** enquanto CI, monitoramento prolongado e validação final com usuários/provedores não estiverem concluídos. Este estudo de caso não afirma que o software está livre de falhas.

### O problema de engenharia

Uma ferramenta comercial com comunicação por mensagens não pode depender de uma única requisição HTTP bem-sucedida. É preciso lidar com indisponibilidade de provedores, mensagens repetidas, sincronização entre canais, arquivos de mídia, permissões de equipes, cobrança recorrente e dados de organizações diferentes — tudo sem perder a rastreabilidade operacional.

O desafio foi estruturar um produto com interface responsiva e serviços especializados, sem transformar integração externa em ponto único de falha silenciosa.

### Stack utilizada no projeto

| Área | Tecnologias utilizadas |
| --- | --- |
| Aplicação web | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Estado e interface | Zustand, TanStack Query, componentes baseados em Radix, React Flow |
| Dados e identidade | PostgreSQL, Supabase, autenticação e Row Level Security (RLS) |
| Serviços | Node.js, Fastify, Python/FastAPI |
| Mensageria | WhatsApp Cloud API, integração Baileys, webhooks, processamento assíncrono |
| Integrações | Stripe Billing, APIs de modelos de IA |
| Qualidade | Vitest, pytest, checagem de tipos, lint, build e testes de contratos |

As bibliotecas e a topologia evoluem ao longo do projeto; esta tabela é uma síntese arquitetural, não um inventário de produção em tempo real.

### Arquitetura em alto nível

```mermaid
flowchart TD
    UI[Aplicação web / PWA] --> API[Camada de API e casos de uso]
    API --> DB[(PostgreSQL com políticas de acesso)]
    API --> BILL[Provedor de assinaturas]
    API --> OUT[(Fila durável de mensagens)]
    PROVIDERS[Provedores de mensageria] --> EVENTS[Recepção e validação de eventos]
    EVENTS --> DB
    EVENTS --> WORKER[Processamento assíncrono]
    WORKER --> OUT
    OUT --> DISPATCH[Despacho com controle de falhas]
    DISPATCH --> PROVIDERS
    WORKER --> AI[Serviço de IA quando necessário]
```

*Diagrama conceitual resumido; não representa endpoints, redes, segredos ou topologia operacional completa.*

### Decisões técnicas com maior valor

1. **Isolamento por organização.** Identidade, permissões e fronteiras de dados foram tratadas como requisitos de arquitetura, incluindo políticas RLS e testes de isolamento.
2. **Mensageria durável.** O processamento assíncrono usa conceitos de outbox, retry e idempotência para que uma falha de provedor não signifique, por definição, perda silenciosa da intenção de envio.
3. **Classificação canônica de mídia.** Um defeito real mostrou que deduzir o tipo de mensagem apenas pelo MIME pode confundir áudio e mensagem de voz. O fluxo foi ajustado para preservar a classificação explícita de origem.
4. **Integrações por contratos.** Provedores de mensagens, pagamentos e IA precisam de limites claros, validação de eventos, estados de erro e rastreabilidade.
5. **Release com evidência.** Testes locais aprovados não bastam, isoladamente, para declarar uma versão estável. O processo diferencia validação local, CI, ambiente real, soak e pilot.

Veja [decisões arquiteturais](docs/03-decisions.md) e [confiabilidade da mensageria](docs/04-messaging-reliability.md).

### Evidências e limitações

O registro interno de qualidade associado ao candidato de release analisado em **11/10/2026** informa:

- **6.324 testes aprovados** somando suítes de frontend, mensageria, gateway, contratos, observabilidade e serviço de IA, com 1 teste marcado como `skipped` e 1 como `todo` no frontend.
- Execução local composta de qualidade com resultado **exit code 0**, incluindo build e checagens estáticas.
- Registros de validação de fluxos com provedores externos, além de pendências documentadas de aceitação e monitoramento.
- **Ainda não é uma certificação pública nem um lançamento Stable aprovado.** As evidências completas estão em repositório privado; os números são transcritos de relatórios internos, não reexecutados neste repositório.

Leia [qualidade e política de evidências](docs/06-quality-and-release.md) para a separação entre *implementado*, *testado*, *observado* e *pendente*.

</details>

## Documentação do estudo de caso

| Documento | O que demonstra |
| --- | --- |
| [Contexto e escopo](docs/01-context.md) | Análise de requisitos e delimitação de responsabilidades |
| [Arquitetura](docs/02-architecture.md) | Decomposição, fluxos e limites de serviços |
| [Decisões / ADRs](docs/03-decisions.md) | Trade-offs e razões por trás das escolhas |
| [Confiabilidade de mensagens](docs/04-messaging-reliability.md) | Tratamento de eventos, mídia, retries e idempotência |
| [Segurança e privacidade](docs/05-security.md) | RLS, autenticação, verificação de webhooks e cuidados com dados |
| [Qualidade e release](docs/06-quality-and-release.md) | Evidências, ressalvas e critérios de go/no-go |
| [Aprendizados](docs/07-lessons-learned.md) | Problemas encontrados, correções e próximos passos |
| [Guia para entrevista](docs/08-recruiter-walkthrough.md) | Perguntas técnicas e caminhos para avaliar o trabalho |

## O que este repositório **não** contém

Não há código-fonte original do NexoLumi, credenciais, segredos, logs de usuários, dumps de bancos, diagramas de rede internos, identificadores de contas, tokens ou configurações de produção. Os exemplos são explicativos e **não podem ser interpretados como código executado em produção**.

Demonstração independente em memória com dados fictícios. Execute com Node.js 24.

```sh
node --test demo.test.mjs
```

---

**Luís Felipe Guimarães Isaías Carneiro** · [07Dev](https://07devpagerp.com.br) · [Autoria e uso](NOTICE.md)

Outros estudos · [Capivara Lanches](https://github.com/luisfecarneiro-dev/capivara-commerce-engineering-case-study) · [Take Burguer & João Gastrobar](https://github.com/luisfecarneiro-dev/take-joao-case-study) · [Glamour Acessórios](https://github.com/luisfecarneiro-dev/glamour-acessorios-case-study) · [Olhar Sem Barreiras](https://github.com/luisfecarneiro-dev/olhar-sem-barreiras-case-study)
