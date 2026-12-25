# Kubernetes com a sua API: minicurso prático

Este material acompanha os sete objetivos da aula de 19/10/2026. Faça uma aula por vez: leia, preveja o resultado, execute e explique em voz alta o que aconteceu. Os exercícios abaixo são para você executar; escrever este material não executa os exercícios no cluster.

## Como estudar

Reserve de 25 a 40 minutos por aula. Primeiro tente responder às perguntas sem consultar. Depois confira a explicação. Você pode consultar a sintaxe dos comandos: o objetivo é entender o efeito de cada ação.

Use o projeto `~/Documents/api-data-hora`. Seu cluster é `docker-desktop`, a imagem inicial é `ghcr.io/tacyohenrique/api-data-hora:1.0.0` e o contêiner escuta na porta 3000. O acesso local que verificamos usa 8081.

## Aula 1 — Do código à orquestração

**Objetivo:** explicar por que Kubernetes entra depois de criar a imagem.

Seu código Node.js implementa duas rotas. `/` responde um JSON com data, versão e hostname. `/health` responde se o processo atende requisições. Express é a biblioteca que recebe a requisição HTTP e executa a função associada à rota.

Uma imagem é o pacote usado para iniciar contêineres: inclui o ambiente Node e os arquivos da aplicação. Um contêiner é uma execução desse pacote. Criar outra cópia do contêiner não exige escrever outra API.

Docker constrói e executa imagens. GHCR armazena as imagens publicadas. Kubernetes coordena a execução no cluster: você declara quantas cópias deseja e qual imagem usar, e seus controladores tentam manter esse estado.

Exemplo: você deseja duas cópias. Se existir apenas uma, o controlador solicita outra. Essa comparação contínua entre estado desejado e observado é chamada reconciliação. Não é garantia de que qualquer falha será resolvida: uma imagem inexistente ou falta de recursos exige correção.

**Leia o Dockerfile:**

- `FROM`: imagem base.
- `WORKDIR`: diretório usado pelas próximas instruções.
- `COPY package*.json ./`: copia os arquivos de dependências.
- `RUN npm ci --omit=dev`: instala as dependências registradas no lockfile, sem as de desenvolvimento.
- `COPY src ./src`: inclui o código.
- `EXPOSE 3000`: documenta a porta; não publica essa porta no computador.
- `CMD`: comando padrão ao iniciar o contêiner.

```bash
cd ~/Documents/api-data-hora
docker build -t api-data-hora:1.0.0 .
```

`build` constrói; `-t` dá nome e tag; o ponto indica o diretório enviado como contexto de construção.

Publicar código e publicar imagem são operações diferentes. `git push` envia commits. `docker push` envia a imagem ao registro. Alterar o código não atualiza automaticamente um contêiner que já está rodando.

**Exercício:** desenhe código → imagem → GHCR → cluster → contêiner. Explique onde entram `git push`, `docker build` e `docker push`.

**Conferência:** código fica no repositório; imagem no registro; processos rodam nos contêineres.

## Aula 2 — Quem faz o quê no cluster

**Objetivo:** identificar os componentes e a responsabilidade de cada um.

| Peça | Responsabilidade |
|---|---|
| Cluster | Conjunto de componentes de controle e máquinas que executam as cargas |
| Node | Máquina física ou virtual do cluster |
| API Server | Recebe as requisições da API Kubernetes |
| etcd | Armazena dados do estado do cluster |
| Scheduler | Escolhe um Node adequado para um Pod ainda sem Node |
| Controladores | Comparam o estado observado com o desejado e tomam ações |
| kubelet | Agente no Node que acompanha a execução dos Pods |
| Runtime | Executa os contêineres, por exemplo containerd |
| kubectl | Cliente que envia pedidos ao API Server |

Um Pod é a unidade de execução do Kubernetes e pode conter um ou mais contêineres. Na sua API, cada Pod contém um contêiner. Pod e contêiner não são sinônimos.

No laboratório, uma máquina pode acumular funções de controle e execução. Duas réplicas no mesmo Node não protegem contra a perda desse Node.

```bash
kubectl config current-context
kubectl get nodes
kubectl get pods -o wide
```

Contexto seleciona cluster, credenciais e possivelmente namespace. Namespace separa grupos de recursos. Sem `-n`, os comandos usam o namespace do contexto, normalmente `default` neste laboratório. `-o wide` pede mais colunas, incluindo Node e IP do Pod.

**Exercício:** encontre o Node dos seus Pods e explique por que instalar `kubectl` sozinho não cria um cluster.

**Conferência:** kubectl é o cliente; o cluster precisa existir para receber os pedidos.

Referência: https://kubernetes.io/docs/concepts/overview/components/

## Aula 3 — Deployment e YAML, campo por campo

**Objetivo:** explicar seu manifesto antes de aplicá-lo.

Abra `k8s/deployment.yaml`. YAML organiza dados com indentação: use espaços, mantenha os níveis alinhados e observe que listas usam `-`.

| Campo | Significado neste projeto |
|---|---|
| `apiVersion: apps/v1` | API do recurso Deployment |
| `kind: Deployment` | Tipo de objeto |
| `metadata.name` | Nome do Deployment: api-data-hora |
| `spec` | Estado que você deseja |
| `replicas: 2` | Quantidade desejada de Pods |
| `selector.matchLabels` | Rótulos usados para identificar os Pods gerenciados |
| `template` | Modelo usado ao criar os Pods |
| `template.metadata.labels` | Rótulos colocados nos Pods |
| `containers` | Lista de contêineres de cada Pod |
| `name: api` | Nome do contêiner, usado também em set image |
| `image` | Registro, proprietário, imagem e tag |
| `imagePullPolicy: IfNotPresent` | Permite usar uma imagem já disponível no Node |
| `containerPort: 3000` | Declara a porta da aplicação; não publica acesso externo |

O Deployment gerencia ReplicaSets, que mantêm os Pods. Quando o modelo de Pod muda, o Deployment normalmente cria outro ReplicaSet para realizar a atualização.

```bash
kubectl apply -f k8s/deployment.yaml
kubectl rollout status deployment/api-data-hora --timeout=120s
kubectl get deployments
kubectl get replicasets
kubectl get pods -l app=api-data-hora
```

`apply` envia a configuração; `-f` informa o arquivo. `rollout status` acompanha a atualização; `--timeout` limita a espera, não cancela a atualização. `-l` seleciona objetos pelo rótulo. `1/1` indica um contêiner pronto de um total de um naquele Pod. `Running` sozinho não comprova prontidão.

**Exercício:** encontre os três lugares onde aparece `app: api-data-hora` considerando Deployment e Service. Explique que cada selector precisa encontrar os labels corretos.

Referência: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/

## Aula 4 — Service e o caminho das portas

**Objetivo:** explicar por onde a requisição passa.

Pods podem ser substituídos e receber outros IPs. O Service oferece um ponto de acesso estável para alcançar os Pods selecionados pelos labels. Seu Service é ClusterIP: seu endereço é interno ao cluster.

Leia `k8s/service.yaml`: `apiVersion: v1` é a API usada pelo Service; `kind: Service` identifica o recurso; `metadata.name` dá o nome; `selector.app` encontra os Pods; `protocol: TCP` especifica o protocolo; `port: 80` é a porta do Service; `targetPort: 3000` é o destino nos Pods.

```bash
kubectl apply -f k8s/service.yaml
kubectl get services
kubectl get endpointslices -l kubernetes.io/service-name=api-data-hora-service
kubectl port-forward service/api-data-hora-service 8081:80
```

Mantenha o último comando aberto. Em outro terminal:

```bash
curl http://localhost:8081/
curl http://localhost:8081/health
```

No uso normal dentro do cluster: cliente → Service na porta 80 → Pod na porta 3000. No acesso com port-forward, kubectl usa o Service para selecionar um Pod e encaminha a conexão até ele. A porta local é 8081. Isso não torna a aplicação pública na internet.

Se a porta estiver ocupada, escolha outra, como `8082:80`. Ctrl+C encerra o encaminhamento; os Pods continuam rodando. Se o Pod selecionado terminar, pode ser necessário iniciar o port-forward novamente.

**Exercício:** explique as três portas sem olhar o texto. Por que atualizar o navegador pelo port-forward não comprova balanceamento entre as réplicas?

**Conferência:** 8081 é local, 80 é do Service, 3000 é da aplicação. O port-forward seleciona um Pod.

Referência: https://kubernetes.io/docs/concepts/services-networking/service/

## Aula 5 — Escala e recuperação automática

**Objetivo:** aumentar as cópias e demonstrar reposição de um Pod.

```bash
kubectl scale deployment api-data-hora --replicas=4
kubectl rollout status deployment/api-data-hora --timeout=120s
kubectl get pods -l app=api-data-hora
```

Escala horizontal muda a quantidade de instâncias. Escala vertical muda os recursos por instância. O comando acima solicita quatro Pods; o cluster ainda precisa ter recursos para executá-los.

O comando `scale` altera o recurso no cluster, não edita o YAML. Se você voltar a aplicar um manifesto com duas réplicas, ele pode restaurar essa quantidade.

Para observar a reposição, abra em um terminal:

```bash
kubectl get pods -l app=api-data-hora -w
```

Em outro, liste os Pods e escolha apenas um da API:

```bash
kubectl get pods -l app=api-data-hora
```

Copie o nome e execute `kubectl delete pod NOME_COPIADO`, substituindo NOME_COPIADO pelo nome real. Você está apagando um Pod do laboratório para observar sua reposição. Não apague o Deployment.

Veja surgir outro Pod com outro nome. O controlador mantém a quantidade desejada criando um substituto. Isso é diferente de reiniciar um contêiner dentro do mesmo Pod. A recuperação também não restaura arquivos sem persistência que você tenha gravado dentro do contêiner.

Volte ao estado do manifesto:

```bash
kubectl scale deployment api-data-hora --replicas=2
kubectl rollout status deployment/api-data-hora --timeout=120s
```

**Exercício:** antes de apagar o Pod, preveja o que muda em nome, quantidade e IP. Depois compare. Saia do acompanhamento com Ctrl+C.

## Aula 6 — Saúde e diagnóstico

**Objetivo:** encontrar evidências antes de tentar corrigir um problema.

Readiness verifica se o contêiner está pronto para receber tráfego. Liveness verifica se precisa ser reiniciado após falhas suficientes. Startup probe pode proteger aplicações que demoram para iniciar, suspendendo as outras probes enquanto a inicialização é avaliada.

No seu YAML, as duas probes fazem GET em `/health` na porta 3000. `initialDelaySeconds` define a espera inicial e `periodSeconds` o intervalo das verificações. O endpoint atual apenas confirma que o processo atende HTTP; ele não verifica banco de dados ou serviços externos.

Referência: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/

Use esta sequência:

```bash
kubectl get pods -l app=api-data-hora -o wide
kubectl describe deployment api-data-hora
kubectl logs deployment/api-data-hora --tail=50
kubectl get events --sort-by=.metadata.creationTimestamp
```

Para investigar um Pod específico, copie seu nome de `get pods` e use `kubectl describe pod NOME_COPIADO` e `kubectl logs NOME_COPIADO`. Se o contêiner reiniciou, `kubectl logs NOME_COPIADO --previous` tenta mostrar os logs da execução anterior disponível. Logs só mostram o que a aplicação escreve; nossa API não registra automaticamente cada requisição.

| Sintoma | Primeira investigação |
|---|---|
| ImagePullBackOff | Eventos: nome/tag, acesso ao registro, rede e credenciais |
| CrashLoopBackOff | Logs atuais e anteriores, comando de início e configuração |
| Pending | Eventos: recursos, agendamento e volumes |
| Running com 0/1 | Describe: readiness e tempo de inicialização |
| Connection refused | Processo, porta, encaminhamento e destino do Service |

**Exercício:** se o Pod está Running mas 0/1, explique por que apenas executar `scale` não resolve necessariamente o problema. Não é preciso quebrar a aplicação para praticar a leitura dos diagnósticos.

## Aula 7 — Atualização real de versão e rollback

**Objetivo:** publicar 1.1.0, atualizar os Pods e voltar a 1.0.0.

Esta aula modifica código, publica uma imagem nova e altera o Deployment quando você executar os comandos. Antes, confira o contexto e confirme que está usando seu laboratório.

A aplicação lê `versao` do package.json. Para produzir uma resposta diferente, altere esse número e construa outra imagem. Só mudar o nome da tag da imagem antiga não muda o código dentro dela.

Na pasta do projeto:

```bash
npm version 1.1.0 --no-git-tag-version
npm test -- --runInBand
docker build -t ghcr.io/tacyohenrique/api-data-hora:1.1.0 .
docker push ghcr.io/tacyohenrique/api-data-hora:1.1.0
```

`npm version` atualiza os arquivos de versão; `--no-git-tag-version` evita criar commit e tag automaticamente. Use outra versão inédita se 1.1.0 já tiver sido publicada. Se o push exigir autenticação, use o login GHCR já configurado; não coloque tokens no código.

Antes de atualizar, consulte o histórico e anote a revisão que usa 1.0.0:

```bash
kubectl rollout history deployment/api-data-hora
kubectl get deployment api-data-hora -o jsonpath='{.spec.template.spec.containers[0].image}'
```

Edite `k8s/deployment.yaml`, trocando somente a imagem para `ghcr.io/tacyohenrique/api-data-hora:1.1.0`. Depois:

```bash
kubectl apply -f k8s/deployment.yaml
kubectl rollout status deployment/api-data-hora --timeout=120s
kubectl rollout history deployment/api-data-hora
kubectl get pods -l app=api-data-hora
```

O Deployment usa por padrão atualização gradual: cria novos Pods e reduz os antigos conforme a prontidão e a estratégia configurada. Isso ajuda a manter disponibilidade, mas não garante ausência de interrupções em qualquer aplicação.

Reabra o port-forward se necessário e veja `versao: 1.1.0` em `/`.

Para desfazer especificamente essa atualização, execute o comando abaixo substituindo NUMERO pela revisão 1.0.0 que você anotou:

```text
kubectl rollout undo deployment/api-data-hora --to-revision=NUMERO
```

Depois acompanhe:

```bash
kubectl rollout status deployment/api-data-hora --timeout=120s
```

Confirme a imagem do Deployment e a resposta `versao: 1.0.0`. O rollback restaura o modelo dos Pods de uma revisão retida; não desfaz commits, não edita os arquivos locais e não restaura dados de banco.

Para deixar o estado declarativo consistente após o exercício, devolva a imagem no YAML para 1.0.0 e aplique o arquivo. O código local pode continuar na versão 1.1.0: isso representa o próximo código, enquanto o cluster foi restaurado para a imagem anterior.

Revisão de Deployment, versão da aplicação e commit Git são identificadores diferentes. Escalar não cria uma revisão de rollout. Alterar o modelo de Pod cria; `rollout restart` também altera esse modelo, mas não publica uma nova versão da aplicação.

**Exercício:** explique por que `rollout undo` não tinha para onde voltar quando só havia a primeira revisão.

## Aula 8 — Sintaxe e memória dos comandos

Formato geral: `kubectl VERBO RECURSO NOME OPÇÕES`. Em `kubectl scale deployment api-data-hora --replicas=2`, o verbo é scale, o recurso é deployment, o nome é api-data-hora e a opção informa a quantidade.

| Intenção | Comando-base |
|---|---|
| Listar | get |
| Ver detalhes e eventos | describe |
| Consultar saída do processo | logs |
| Aplicar manifesto | apply -f |
| Ajustar quantidade | scale |
| Acompanhar atualização | rollout status |
| Consultar revisões | rollout history |
| Restaurar revisão | rollout undo |
| Encaminhar acesso local | port-forward |

No Bash, uma única barra invertida no final da linha continua o comando na próxima linha. Duas barras podem virar um argumento literal. No começo, prefira uma linha por comando.

## Desafio final sem copiar os comandos

1. Confirme o contexto e a saúde do Node.
2. Aplique Deployment e Service e comprove que há duas réplicas prontas.
3. Abra a API localmente e explique cada porta.
4. Aumente para quatro réplicas e comprove a prontidão.
5. Exclua um único Pod da API e observe a reposição.
6. Volte para duas réplicas.
7. Publique uma versão nova, atualize, comprove a resposta e restaure a anterior.
8. Consulte logs e eventos e explique o que cada fonte informa.
9. Confira se o manifesto representa a imagem e a quantidade que você quer manter.

Você concluiu quando consegue prever e explicar os efeitos, além de executar os comandos. Se travar, consulte só a sintaxe, feche a referência e tente outra vez.

## Revisões para não depender de decorar

- Hoje: explique imagem, contêiner, Pod, Deployment e Service sem ler.
- Amanhã: refaça acesso, escala e reposição de Pod.
- Daqui a três dias: explique o YAML campo por campo e faça o diagnóstico pela sequência de evidências.
- Daqui a sete dias: execute o desafio final e registre onde precisou consultar.
- Daqui a quatorze dias: repita apenas o que ainda errou.

Perguntas rápidas com respostas para conferir depois:

1. Quem escolhe o Node? Scheduler.
2. Quem mantém a quantidade de Pods de um ReplicaSet? O controlador de ReplicaSet.
3. Readiness reinicia o contêiner? Não; controla sua prontidão para receber tráfego.
4. Liveness pode provocar reinício? Sim, após falhas suficientes conforme a configuração.
5. Scale edita o YAML? Não.
6. Port-forward torna a API pública? Não por padrão; o acesso fica no computador local.
7. Dois Pods no mesmo Node resolvem a falha desse Node? Não.
8. Rollback atualiza o código local? Não.
9. Pod Running significa pronto? Não necessariamente; confira READY e condições.
10. Git push atualiza a aplicação no cluster sozinho? Não; depende de uma automação que implemente esse fluxo.
