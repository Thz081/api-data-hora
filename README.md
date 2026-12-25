# Backend Node.js — Data e Hora

Backend simples desenvolvido com Node.js e Express.

## Endpoints

### 1. `GET /`
Retorna a data e a hora atuais no fuso horário de Recife.

**Exemplo de resposta:**
```json
{
  "mensagem": "Data e hora atuais",
  "dataHora": "terça-feira, 28 de julho de 2026 às 13:30:00",
  "iso": "2026-07-28T16:30:00.000Z",
  "fusoHorario": "America/Recife",
  "versao": "1.0.0",
  "pod": "api-data-hora-exemplo"
}
```

### 2. `GET /health`
Retorna a verificação de saúde da aplicação.

**Exemplo de resposta:**
```json
{
  "status": "OK"
}
```

## Requisitos

- Node.js 18 ou superior / Docker
- npm

## Como executar localmente

Abra o terminal na pasta do projeto e execute:

```bash
npm install
npm start
```

O servidor ficará disponível em `http://localhost:3000`.

### Executar testes
```bash
npm test
```

## Executar com Docker

Construir a imagem Docker:
```bash
docker build -t api-data-hora .
```

Iniciar o container:
```bash
docker run -d -p 3000:3000 --name api-data-hora api-data-hora
```

## CI/CD e publicação no GHCR

O projeto possui dois workflows:

- `.github/workflows/ci.yml`: executa `npm ci`, todos os testes e valida o `docker build` em pushes para `main` e pull requests.
- `.github/workflows/publish-image.yml`: é disparado somente quando uma tag SemVer no formato `vX.Y.Z` é enviada para o GitHub. Os testes são executados antes da publicação; se passarem, a imagem é criada e publicada no GitHub Container Registry.

### Publicar uma versão

Depois de enviar o workflow e o código para `main`, crie e envie uma tag apontando para o commit desejado:

```bash
git tag -a v1.0.0 -m "Versão 1.0.0"
git push origin v1.0.0
```

A imagem ficará disponível em:

```text
ghcr.io/<proprietario>/<repositorio>:1.0.0
ghcr.io/<proprietario>/<repositorio>:1.0
ghcr.io/<proprietario>/<repositorio>:latest
```

O workflow usa o `GITHUB_TOKEN` fornecido pelo GitHub Actions; não é necessário criar um token pessoal para essa publicação.

### Executar a imagem publicada

```bash
docker pull ghcr.io/<proprietario>/<repositorio>:1.0.0
docker run --rm -p 3000:3000 ghcr.io/<proprietario>/<repositorio>:1.0.0
```

Em seguida, acesse `http://localhost:3000/health`.

## Laboratório Kubernetes

A API inclui `versao` e `pod` (hostname) na resposta de `/`, além dos campos de data e fuso existentes. Os manifestos em `k8s/` configuram duas réplicas, readiness/liveness em `/health` e Service ClusterIP na porta 80, encaminhando para 3000.

### Imagem do laboratório

```bash
docker build -t api-data-hora:1.0.0 .
docker run --rm -p 3000:3000 api-data-hora:1.0.0
```

Encerre o teste com Ctrl+C. Depois de autenticar o Docker no GHCR com uma credencial da conta `tacyohenrique` com permissão `write:packages`:

```bash
docker tag api-data-hora:1.0.0 ghcr.io/tacyohenrique/api-data-hora:1.0.0
docker push ghcr.io/tacyohenrique/api-data-hora:1.0.0
```

Para seguir o laboratório sem configurar credenciais no cluster, deixe o pacote público no GitHub após a publicação.

As evidências em `entregas/` foram gravadas quando a conta se chamava `Thz081`. Por isso mostram `ghcr.io/thz081`; as mesmas imagens estão em `ghcr.io/tacyohenrique`.

### Deployment e Service

```bash
kubectl get nodes
kubectl apply -f k8s/deployment.yaml
kubectl rollout status deployment/api-data-hora --timeout=120s
kubectl get pods
kubectl apply -f k8s/service.yaml
kubectl get services
kubectl port-forward service/api-data-hora-service 8080:80
```

Com o port-forward aberto, acesse http://localhost:8080 e http://localhost:8080/health. O port-forward seleciona um Pod; atualizar a página não comprova balanceamento entre réplicas.

### Escalabilidade horizontal

```bash
kubectl scale deployment api-data-hora --replicas=4
kubectl rollout status deployment/api-data-hora --timeout=120s
kubectl get pods
kubectl scale deployment api-data-hora --replicas=2
kubectl rollout status deployment/api-data-hora --timeout=120s
kubectl get pods
```

O comando `scale` não altera o YAML. O manifesto permanece com duas réplicas.

## Conferir o horário do Recife

Na raiz, rode `npm ci` e `npm test -- --runInBand`. Repita com `TZ=UTC npm test -- --runInBand` no Linux. A API mantém o instante ISO em UTC e apresenta a data em `America/Recife`. À 1h30 UTC de 2 de janeiro de 2026, a hora local ainda é 22h30 do dia 1º.
