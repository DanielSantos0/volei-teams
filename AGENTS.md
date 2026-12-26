# Guia de manutenção do VôleiTeams

## Escopo e arquitetura

Aplicação mobile-first em português do Brasil, com foco no Chrome de celular. Preserve a execução estática no Vercel e o funcionamento sem backend, conta ou banco de dados.

- `src/main.tsx` carrega React, a fonte local e o CSS. `vite.config.ts` ativa React e o plugin oficial do Tailwind CSS.
- `src/domain.ts` concentra os tipos e as transições de estado. Mantenha as regras independentes do DOM, React e LocalStorage. Para testar embaralhamentos, injete uma função aleatória que devolva valores em [0, 1).
- `src/storage.ts` valida o estado lido da chave `volei-teams:v1`. `src/App.tsx` controla as telas, a animação e a gravação automática. Trate falhas de leitura e escrita. Ao mudar o formato, planeje a migração dos dados existentes.
- `src/components/Setup.tsx` cuida do cadastro e da seleção. `Results.tsx` cuida da escalação, das reservas e do compartilhamento. `UI.tsx` reúne controles, diálogos e o resumo das trocas.
- `src/styles.css` define o tema e estilos compartilhados. `public/` contém SVGs locais.
- Os testes de domínio e persistência ficam junto aos respectivos módulos em arquivos `*.test.ts`.

## Invariantes

1. Jogadores têm IDs estáveis. Normalize espaços e ignore nomes repetidos independentemente de caixa. Renomear mantém o ID. O histórico preserva os nomes da época.
2. `selected` e `size` representam o próximo sorteio. Alterá-los deve preservar a escalação vigente. O tamanho padrão é 4 e o mínimo é 1.
3. Embaralhe uma cópia dos IDs selecionados com Fisher–Yates. Forme o máximo de times completos e envie o resto à reserva. Rejeite IDs repetidos, desconhecidos e seleções menores que um time.
4. Cada jogador ativo aparece exatamente uma vez entre times e reservas. Uma troca envolve um único time e quantidades iguais, positivas, de entradas e saídas. Preserve os demais times e a ordem dos jogadores que ficam.
5. Novos reservas entram no cadastro e na seleção. Retirar da reserva desmarca o jogador e mantém o cadastro. Só permita reintegrar quem está fora de todos os times e da reserva.
6. Registre a troca mais recente no início de `history`. O identificador `draw.lastSwap` permite uma única reversão. Desfazer restaura as posições e marca o registro como desfeito. Um novo sorteio ou a remoção de uma saída envolvida invalida a reversão.
7. Confirme um novo sorteio e qualquer exclusão que encerre a escalação. Informe consequências antes da ação. Preserve o histórico, exceto quando o usuário confirmar **Zerar tudo**. Nesse caso, restaure `initialState` e limpe os campos temporários. A gravação deve afetar apenas a chave do VôleiTeams.

## Padrões e validação

- Use TypeScript estrito, componentes funcionais e atualizações imutáveis. Evite duplicar estado derivado. Mantenha textos e mensagens em pt-BR.
- Use botões acessíveis ao toque, rótulos em controles com ícone, foco visível e indicação textual além de cores. Respeite a preferência por movimento reduzido.
- Use npm e mantenha `package-lock.json` atualizado. Não inclua `dist/`, `node_modules/` ou artefatos temporários no Git.
- Execute `npm ci` em uma cópia nova. Rode `npm test` e `npm run build` antes de concluir alterações. Adicione testes ao mudar regras ou o formato dos dados.
- Para alterações de interface, verifique larguras de 320 e 390 px e desktop. Teste 15 jogadores em grupos de 4, troca de dois reservas, recarga, desfazer, troca manual, compartilhamento e cancelamento de novo sorteio.
