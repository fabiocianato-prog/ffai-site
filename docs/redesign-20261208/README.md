# Revisão das 22 páginas FF.AI

As 22 páginas estão redesenhadas e conferidas segundo o guia visual aprovado da home. O conjunto preserva textos, SEO, URLs, formulários, vídeos, medições e ordem dos scripts originais, considerando as exceções de copy previamente autorizadas.

Em **08/12/2026, por volta de 23h de Brasília**, o Dr. Fábio autorizou expressamente o envio do pacote ao PR rascunho. Essa autorização não inclui merge, deploy ou publicação em produção. O PR permanece em rascunho e o Diagnóstico continua retido.

## Validação

| Conferência | Resultado |
|---|---|
| Larguras de tela | 22 páginas × 320, 375, 768, 1024 e 1440px: **110/110** |
| Navegação | 20 estados de abas e 11 menus conferidos |
| Campanhas | 16 cliques preservaram UTM e gclid |
| Implantação e Plano | Filtros, diálogos, marcação simulada e estado sem chave conferidos |
| Impressão do Folder | 8 páginas A4; retrato, botões e frase final completos |
| Impressão da Apresentação | 11 páginas A4; sem os títulos órfãos e cortes identificados |
| Preservação | 22/22 páginas na comparação estática; 21/21 verificações originais de Atendimento, 11/11 de Conteúdo e 12/12 de Diagnóstico |

Os ensaios usaram Chrome isolado, fonte e assets locais e respostas simuladas nos painéis. Não houve gravação de leads, envio de mensagens ou conversões reais. As medições de contraste e layout não equivalem a certificação universal WCAG nem comprovam funcionamento de CDNs, banco ou integrações em produção.

Os dois retestes completos posteriores, às 22:30 e 22:33, também passaram 110/110 larguras, inclusive Folder em 768px. O aviso de ausência de `/.image-slots.state.json` pertence a um recurso opcional preexistente do Folder; não é erro de JavaScript da página.

## Páginas incluídas

| Grupo | Rotas |
|---|---|
| Prioridade inicial | `/atendimento`, `/conteudo`, `/diagnostico` |
| Produtos e vendas | `/consultoria-comercial-para-clinicas`, `/ecossistema`, `/apresentacao`, `/folder`, `/implantacao`, `/plano`, `/visita` |
| Conversão | `/obrigado`, `/demonstracao` |
| Guias | `/crm-para-clinicas`, `/crm-para-clinica-medica`, `/crm-para-clinica-odontologica`, `/ia-para-whatsapp-de-clinica`, `/implantacao-de-ia-em-clinicas`, `/comparativo-crm-ia-para-clinicas`, `/governanca` |
| Jurídicas | `/termos`, `/privacidade`, `/diagnostico-termos` |

## Capturas finais

As folhas abaixo mostram as aberturas reais renderizadas das 22 páginas. As capturas complementam a conferência das páginas inteiras e dos estados interativos.

| Largura | Folhas de captura |
|---|---|
| Computador, 1440px | [1](final-22-tops-1440-1.jpg) · [2](final-22-tops-1440-2.jpg) · [3](final-22-tops-1440-3.jpg) · [4](final-22-tops-1440-4.jpg) |
| Celular, 375px | [1](final-22-tops-375-1.jpg) · [2](final-22-tops-375-2.jpg) · [3](final-22-tops-375-3.jpg) · [4](final-22-tops-375-4.jpg) |

## Evidências e integridade

- [`qa-final.json`](qa-final.json) é a fotografia da conferência consolidada às **22:12**, anterior à autorização de envio. Os campos que descrevem bloqueio da transferência e PR ainda com três páginas são históricos; não representam o estado após esta sincronização.
- [`manifesto-candidato-final.json`](manifesto-candidato-final.json) identifica os arquivos conferidos e a base do PR, `acd9af9be0da8acd259afbf0d43892c84d7170b8`.
- [`validacao-patch.json`](validacao-patch.json) registra `git apply --check` e aplicação isolada das 22 alterações: 19 páginas restantes e três assets novos, equivalentes aos candidatos após normalizar CRLF/LF.
- Antes do envio, os 28 candidatos completos, 22 HTML e seis CSS/JS, coincidiam com os hashes da conferência e com o ZIP autorizado. Os PDFs regenerados posteriormente diferem das provas do ZIP somente nas datas internas de criação/modificação.

## Diagnóstico retido e publicação

A publicação do Diagnóstico depende da decisão já adiada sobre captura parcial antes do aceite e da correção/comprovação de persistência no backend. Permanecem registrados erros ignorados na atualização do lead e da atribuição, além de reenvio que pode remover `toque_at`. Esta etapa não alterou o servidor nem o comportamento de envio parcial.

O aceite visual não comprova gravação real no Supabase. Resolver essas pendências e obter autorização de publicação continuam sendo etapas separadas. **Sem merge ou produção nesta entrega.**
