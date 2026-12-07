# Protocolo 30

Painel pessoal para seguir o plano de 30 dias pelo celular: cardápio com horários e macros, registro de cada refeição, treinos com dados do Apple Watch, banco de calorias com compensação automática, peso e medidas com datas, e um modelo 3D do corpo que muda conforme as medidas.

Tudo roda no seu servidor. Não usa IA nem serviços externos: os cálculos são feitos no próprio app. Quando quiser uma análise, você exporta um arquivo e leva para a IA que preferir (veja abaixo).

## O que o app faz

Visual claro, com cartões brancos e a barra de abas flutuante embaixo: **Diário, Treino, Banco, Progresso e Eu**. No topo ficam o sino com o número de registros pendentes, a busca de alimentos, o calendário e o seu avatar.

- **Diário**: o dia escolhido (hoje ou qualquer outro, pela faixa da semana ou pelo calendário). Mostra a sequência de dias com tudo registrado, o resumo do dia (gordura, carboidrato, proteína, meta e calorias registradas), o saldo do banco e um cartão por refeição. Cada refeição tem o **+** verde, e a refeição do momento (ou uma que já passou sem registro) tem três botões direto no cartão: **Segui**, **Troquei** e **Pulei**. Segui e Pulei salvam com um toque e mostram **Desfazer**.
- **Troquei**: abre a lista de **Recentes** (o que você já registrou antes), prontos (lanches, refeições, doces, bebidas e opções leves como chá, café, gelatina zero e shake de whey), alimentos da tabela ou calorias digitadas.
- **A mais / a menos**: ajuste cada item do prato (toque no nome para marcar que não comeu, ou mude as gramas) e adicione o que comeu fora do prato, como um copo de refrigerante. O resultado decide se fica "a mais" ou "a menos".
- **Dia fora do plano**: para o dia em que você comeu sem seguir o cardápio e não lembra os detalhes. Você escolhe um total aproximado; as refeições sem registro viram "pulei" e entra uma estimativa nos lanches e outros, em vez de o dia contar como plano seguido.
- **Pendências (sino)**: refeições que passaram sem registro, treinos encerrados sem registro e dias sem passos, nos últimos 7 dias, com Segui, Troquei e Pulei ali mesmo e "Segui todas".
- **Hábitos**: lembretes do protocolo que não entram nas calorias. O contador de água (copos de 250 ml) e uma lista de marcar (fibra antes do almoço, café antes do spinning, chá depois do jantar, horário de dormir). Cada hábito pode valer todo dia ou só em dias de spinning, de musculação ou sem treino.
- **Horários**: ao registrar, o app guarda a hora em que você comeu. Se uma refeição saiu do horário, só as próximas que ficariam perto demais andam: cada uma fica entre o intervalo do cardápio (até 2h30) e esse intervalo + 30 min depois da anterior. Um café às 08:00 (era 06:15) leva o lanche para 10:30 e deixa o almoço às 13:00. Os treinos seguram o horário: o pré-treino não passa de 30 min antes da musculação, a refeição depois do treino fica presa ao treino e nada passa das 20:30. Refeição pulada não segura horário.
- **Treino**: spinning e musculação planejados por data, registro de calorias ativas e totais, FC média e esforço percebido (RPE), passos, calendário de 30 dias, zonas para configurar no Apple Watch e histórico.
- **Banco**: saldo de calorias (crédito ou débito) em relação ao plano, semanal: zera toda segunda, e só o saldo negativo do domingo passa para a semana seguinte (crédito não acumula de uma semana para outra). Tem o extrato de todos os dias, o fechamento de cada semana e um planejador de compensação em 1 a 14 dias, pela comida, por atividade extra ou pelos dois. O planejador respeita limites seguros. Também dá para escolher absorver o débito e aceitar um pequeno atraso.
- **Progresso**: peso em jejum com tendência, ritmo semanal, modelo 3D com linha do tempo e comparação com o primeiro registro, gráficos de cada medida, composição corporal estimada, revisão do dia 14 e gasto calórico real estimado pela balança.
- **Eu**: perfil, exportar a evolução para uma IA, atualizar o protocolo por arquivo, histórico de versões, metas, agenda, hábitos, limites do banco, ciclo e backup.
- **Recomeçar do zero**: em Eu → Ciclo (ou com um arquivo de protocolo que tenha `"recomecar": true`), o dia escolhido vira o novo dia 1. Banco, pendências e sequência zeram, a compensação em andamento é encerrada e os marcos (peso e medidas de partida, modelo 3D, revisão do dia 14, dia 30) contam a partir dele. Os registros antigos ficam guardados no servidor e no backup, fora das contas.
- **Marco**: uma data importante (ex.: uma viagem), com contagem regressiva no Diário. Dá para definir em Eu → Ciclo ou no arquivo de protocolo (`"marco": { "nome": "Praia", "data": "2026-12-22" }`).

## Exportar para IA e atualizar o protocolo

1. Em **Eu → Dados e IA**, toque em **Exportar evolução (.json)**. No iPhone abre a folha de compartilhamento: mande o arquivo direto para o app do Claude (ou outra IA), salve em Arquivos ou use **Copiar como texto** para colar numa conversa.
2. O arquivo traz tudo: perfil, resumo (peso, cintura, composição, banco, aderência, revisão), o protocolo em vigor, o histórico de versões, todos os dias (refeições, extras, treinos, passos e saldo), medidas e compensações. Ele já vem com um **prompt** dizendo à IA como analisar e como devolver mudanças.
3. Se a IA sugerir mudanças, ela devolve um JSON no formato `protocolo-30/protocolo`. Em **Atualizar protocolo**, escolha o arquivo (ou cole a resposta inteira: o app acha o JSON no meio do texto). Antes de aplicar, o app mostra o que muda, os erros que impedem a importação e os avisos (ex.: cardápio que não bate com a meta, proteína abaixo de 1,6 g/kg).
4. A mudança vira uma **nova versão** com data de início. Os dias anteriores continuam calculados com a versão que valia neles, então o banco e o histórico não mudam para trás. Dá para apagar uma versão em **Eu → Protocolo em vigor → Versões**.

O arquivo pode ser completo ou parcial: o que não vier continua igual. Exemplo mínimo:

```json
{
  "tipo": "protocolo-30/protocolo",
  "nome": "Semana 3 · mais passos",
  "aPartirDe": "2026-12-07",
  "observacoes": "Passos para 12 mil.",
  "protocolo": { "targets": { "kcal": 2150, "p": 197, "c": 215, "f": 56, "steps": 12000 } }
}
```

Seções aceitas em `protocolo`: `targets` (meta diária), `meals` (cardápio completo, com itens `{ "food": id, "grams": g }`, `{ "label", "kcal", "p", "c", "f" }` ou `{ "free": "texto" }`), `foods` (alimentos novos, valores por 100 g), `training` (dias, horários, sessões de spinning, metas de calorias ativas, zonas), `bank` (limites do banco), `reductionLadder` (ordem dos cortes), `substitutions` e `habits` (lembretes diários: `{ "id", "name", "detail", "target", "unit", "when": "todos" | "spinning" | "musculacao" | "descanso", "icon" }`). Em **Protocolo em vigor → Baixar este protocolo** você tem o arquivo completo da versão atual para usar de modelo.

## Como o banco de calorias calcula

Todo dia é comparado com o plano.

| Item | Cálculo |
|---|---|
| Comida | Meta do dia menos o que você comeu. Uma refeição sem registro conta como plano seguido. |
| Treino | Calorias ativas do relógio menos a meta da sessão. Treino não feito desconta a meta inteira. |
| Passos | (passos − meta) × kcal por passo, que é calculado pelo seu peso. |

- Créditos de treino e de passos valem 75%, porque relógios costumam superestimar o gasto. Os débitos valem 100%. A porcentagem pode ser mudada em Eu.
- A meta de cada tipo de treino é calibrada pela mediana das suas 3 primeiras sessões registradas. Se uma versão nova do protocolo muda aquela sessão, a calibração dela recomeça.
- Sem as calorias do relógio, "Fiz parte" conta como metade da meta da sessão.
- Na compensação, o app corta no máximo 300 kcal de comida por dia, nunca deixa o dia abaixo de 1.950 kcal e pede no máximo 300 kcal ativas extras. A proteína e o pré-treino ficam sempre intactos. Com a compensação ativa (ou com a meta abaixo do cardápio), tocar em **Segui** registra a refeição já com o corte do dia.
- Cada dia usa as metas e o cardápio da versão do protocolo que valia nele.

## Publicar no Easypanel

1. **Token do GitHub (só se o repositório for privado).** No GitHub, abra Settings → Developer settings → Personal access tokens.
   - Token clássico: marque o escopo `repo`. Para o deploy automático, marque também `admin:repo_hook`.
   - Token fine-grained: dê acesso ao repositório `protocolo-30` com Contents de leitura e, para o deploy automático, Webhooks de leitura e escrita.

   No Easypanel, vá em **Settings → Github**, cole o token e salve.
2. **Criar o serviço.** Abra um projeto, clique em **New Service** e escolha **App**.
3. **Source.** Escolha **GitHub** e preencha:
   - Repositório: `lucasaraujosgc-hue/protocolo-30`
   - Branch: `main`
   - Build Path: `/`

   O Easypanel encontra o `Dockerfile` sozinho; se pedir, em **Build** escolha **Dockerfile**.
4. **Environment.** Adicione a variável abaixo, trocando pela sua senha:

   ```
   APP_PASSWORD=uma-senha-forte-aqui
   ```

   `SESSION_SECRET` é opcional. Se ficar vazio, o app gera um e guarda no volume.
5. **Storage (obrigatório).** Adicione um **Volume** com o nome `data` e o caminho de montagem `/app/data`. Sem isso, seus registros somem a cada novo deploy.
6. **Domains.** Adicione o domínio que você quer usar e coloque **3000** como porta de destino.
7. Clique em **Deploy**. Para publicar sozinho a cada push no GitHub, use **Enable Auto Deploy**.
8. No iPhone, abra o endereço no Safari e toque em Compartilhar → **Adicionar à Tela de Início**. O app abre em tela cheia, como um aplicativo.

Na primeira vez, o app pede a senha e depois altura, idade e o dia 1 do protocolo.

## Backups

- O servidor guarda uma cópia automática por dia (últimos 30 dias) em `/app/data/backups`, e outra antes de cada restauração.
- Em **Eu → Backup** você salva o backup completo (formato do servidor) e o restaura depois. O arquivo para IA é outro: ele serve para análise, não para restaurar.

## Rodar no computador

```bash
npm install
cp .env.example .env    # defina APP_PASSWORD
npm run build
APP_PASSWORD=sua-senha npm start   # http://localhost:3000
```

Para desenvolver com recarga automática, deixe o servidor rodando (`APP_PASSWORD=... npm run dev:server`) e, em outro terminal, rode `npm run dev` (http://localhost:5173). Os testes dos cálculos rodam com `npm test`.

## Estrutura

```
server/            API em Express: login por senha, validação e armazenamento em JSON com backup diário
web/src/lib/       protocolo versionado (cardápio, metas, treinos, regras do banco), exportação para IA,
                   alimentos e o motor de cálculo (banco, compensação, composição)
web/src/screens/   telas: Diário, Treino, Banco, Progresso e Eu
web/src/components modelo 3D (three.js), gráficos, folhas de registro
```

## Aviso

O app organiza um plano de emagrecimento e estima valores com fórmulas, que têm margem de erro. Ele não substitui o acompanhamento de nutricionista e médico.
