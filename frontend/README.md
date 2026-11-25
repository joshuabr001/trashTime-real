# Frontend do TrashTime

Aplicação web em Vite, React e TypeScript para o cidadão e a gestão da coleta em Belém do Pará.

## Executar

Em terminais separados, inicie o PostgreSQL e a API conforme `backend/README.md` e depois execute, na pasta `frontend`:

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`. Por padrão, o frontend chama `http://localhost:3333`. Se a API estiver em outro endereço, crie `frontend/.env.local` com `VITE_API_URL=https://sua-api` e reinicie o Vite. Configure o mesmo endereço de origem do frontend em `FRONTEND_ORIGIN` no backend.

## Áreas

- **Cidadão:** mapa de caminhões com posições recentes, rotas e horários, cadastro de endereço por CEP e relatos. Cadastro e login são feitos na própria interface.
- **Gestão:** após login de administrador, cadastra caminhões, promove motoristas, organiza rotas, dias de coleta e paradas, e acompanha relatos.

O mapa usa Leaflet e imagens do OpenStreetMap. O CEP é consultado no ViaCEP e a busca de coordenadas usa Photon. Se o endereço não for encontrado com segurança no mapa, ele ainda pode ser salvo sem coordenadas. Os caminhões mostrados vêm da API do TrashTime; esta interface não simula rastreamento.

`npm run build` gera a versão estática em `dist/`. `npm run format` organiza o código fonte com Prettier.
