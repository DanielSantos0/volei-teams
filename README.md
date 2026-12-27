# VôleiTeams

Aplicação web para organizar partidas pelo celular. Permite cadastrar jogadores, sortear times completos, administrar reservas e compartilhar a escalação. Funciona integralmente no navegador com React, TypeScript, Vite, Tailwind CSS e LocalStorage.

## Instalação e execução

Use Node.js 24 e npm. O projeto foi validado com Node.js 24.13.1 e npm 11.8.0.

```sh
git clone https://github.com/DanielSantos0/volei-teams.git
cd volei-teams
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite, normalmente `http://localhost:5173`. Se o repositório já estiver na sua máquina, execute apenas os dois últimos comandos na raiz do projeto.

Para testar no celular, conecte computador e telefone à mesma rede Wi-Fi de confiança e execute `npm run dev -- --host`. No Chrome do celular, abra o endereço de rede exibido pelo Vite. A cópia automática pode exigir HTTPS ou localhost. Se ela estiver indisponível, a aplicação mostra o texto para seleção manual.

## Como organizar uma partida

1. Digite um nome ou use **Adicionar lista**. Separe por linha, vírgula ou ponto e vírgula. A aplicação ignora nomes repetidos, inclusive diferenças apenas de caixa ou espaços. Use apelidos ou sobrenomes para homônimos.
2. Confira os participantes marcados. Os novos jogadores começam selecionados. Ajuste o tamanho do time, inicialmente quatro. Você precisa de pelo menos um time completo.
3. Toque em **Sortear times**. Com 15 participantes e quatro por time, por exemplo, serão três times completos e três reservas.
4. Para uma troca, marque um ou mais reservas, toque em **Substituir** e escolha o time. Use **Sorteio** para sortear as saídas ou **Manual** para escolher quem sai. O resumo destaca as entradas e saídas e permite desfazer a última troca.
5. Em **Reservas**, use **+** para cadastrar novos jogadores ou incluir quem ficou fora do sorteio. Remover um reserva mantém seu cadastro e o desmarca para o próximo sorteio.
6. Quando houver reservas suficientes, toque em **Criar Time** para usar os primeiros da lista ou marque antes os nomes de um time completo. Confira e confirme. Repita para criar mais times sem alterar os anteriores. Por exemplo, com dois times de quatro e cinco reservas, criar o Time 3 deixa uma pessoa na reserva.
7. Para dissolver um time, toque em **⋮** ao lado do nome dele. Marque só quem vai embora e confirme em **Dissolver time**. Quem saiu continua no cadastro, desmarcado. Os demais vão para o fim da reserva, na ordem do time. Sem marcar ninguém, o time inteiro vai para a reserva. Os outros times mantêm seus números e cores. Ao criar outro time, o app reutiliza o menor número livre.
8. Use **Copiar** ou **WhatsApp** para compartilhar times e reservas. O envio é confirmado por você no WhatsApp.
9. Em **Configurar novo sorteio**, edite o cadastro ou altere a seleção. Você pode voltar aos times atuais. Um novo sorteio exige confirmação. Excluir alguém que está em um time encerra a escalação mediante confirmação. Para preservar os times, substitua a pessoa antes de excluí-la.

### Imunidade de substituição

A imunidade começa ativada. O escudo identifica quem entrou na última troca de cada time, manual ou por sorteio. Na próxima troca por sorteio desse time, o app escolhe primeiro entre os jogadores sem escudo. Se não forem suficientes, o app avisa antes da confirmação e sorteia só as saídas que faltam entre os protegidos. Por exemplo, com dois escudos em um time de quatro e três entradas, saem os dois sem escudo e um dos protegidos.

Na troca manual, qualquer jogador pode sair. Cada troca renova os escudos apenas para quem entrou naquele time. **Desfazer** restaura a proteção anterior. Times novos começam sem escudos.

Para mudar a regra durante a partida, toque em **Configurar novo sorteio**, altere **Imunidade de substituição** em **Configuração** e toque em **Voltar aos times**. A preferência fica salva neste navegador. Ao religar, valem as últimas entradas de cada time, inclusive as feitas com a regra desligada.

### Começar com outro grupo

Se os times já estiverem formados, toque em **Configurar novo sorteio**. No topo da tela de configuração, selecione **Zerar tudo** e confirme em **Apagar tudo**. Essa ação apaga o cadastro, a seleção, os times, as reservas e o histórico deste navegador, e restaura quatro jogadores por time com a imunidade ativada. Não é possível desfazê-la. Para manter o cadastro e o histórico, use **Sortear novamente**.

## Persistência

A chave `volei-teams:v1` guarda o cadastro, a seleção, o tamanho desejado, a escalação atual e o histórico de substituições. O histórico permanece após um novo sorteio. O último movimento do sorteio atual pode ser desfeito mesmo após recarregar, desde que os jogadores envolvidos continuem disponíveis. Dissolver o time da última troca invalida essa opção, assim como remover da reserva quem acabou de sair desse time ou colocá-lo em um novo time.

Os dados ficam no navegador e endereço usados. Localhost, endereços de prévia e produção têm armazenamentos separados. Não há sincronização entre dispositivos, autenticação ou backup remoto. Limpar os dados do site apaga os registros. Evite editar em duas abas ao mesmo tempo.

## Testes e produção

| Comando | Finalidade |
| --- | --- |
| `npm test` | Executa a suíte do Vitest uma vez. |
| `npm run build` | Verifica TypeScript e gera os arquivos estáticos em `dist/`. |
| `npm run preview` | Serve o último build para conferência local. |

## Publicação no Vercel

1. Envie a branch principal para o GitHub com `git push -u origin main` caso ainda não esteja no remoto.
2. No [painel de novos projetos](https://vercel.com/new), conecte sua conta do GitHub e importe o repositório `volei-teams`.
3. Confira o preset **Vite**, a raiz do repositório, o comando de build `npm run build` e a saída `dist`. Use Node.js 24.x. O app dispensa variáveis de ambiente.
4. Selecione **Deploy**. Abra a URL publicada no Chrome e confira um sorteio e uma recarga. Para as próximas publicações, envie as mudanças à branch de produção configurada no projeto.

Consulte a [documentação de Vite no Vercel](https://vercel.com/docs/frameworks/frontend/vite) para opções de implantação. As regras para manutenção estão em [AGENTS.md](./AGENTS.md).
