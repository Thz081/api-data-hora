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
  "fusoHorario": "America/Recife"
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
