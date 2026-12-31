# How the lessons were chosen

Lessons cover what a person in Brazil says and hears on an ordinary day. This page records the evidence and the rules, so new decks stay practical.

## Evidence

**Words.** [FrequencyWords pt_br](https://github.com/hermitdave/FrequencyWords) ranks words by use in Brazilian film and TV subtitles, the closest large open source to everyday speech. Ranks (1 is most common):

| Use | Words and rank |
| --- | --- |
| Agreeing, permission | bem 24, sim 30, pode 47, certo 59, posso 79 |
| Wanting, needing | quero 73, preciso 143, queria 167 |
| Thanks and courtesy | obrigado 112, obrigada 205, favor 106, desculpa 618, licença 455 |
| Greeting | oi 192, olá 206, prazer 524, tchau 571 |
| Asking | onde 72, quanto 184, cadê 1205 |
| Not following | entendo 360, entendi 703, devagar 1237 |
| Spoken short forms | pra 101, tá 363, pro 702, né 981 |

**Situations.**

- Paying: Pix is used by 76.4% of Brazilians, debit cards by 69.1%, cash by 68.9% ([Central Bank survey, 2024](https://www.infomoney.com.br/?p=2691240)). Checkout has fixed questions: "CPF na nota?", "Débito ou crédito?" ([The Brazilian Ways](https://thebrazilianways.com/?p=107581)).
- Messaging: 97% of WhatsApp users open it every day, and 80% send voice messages ([Opinion Box, 2025](https://canaltech.com.br/apps/o-que-os-brasileiros-mais-fazem-no-whatsapp-segundo-pesquisa/)).
- Phrasebooks agree on greetings, asking to repeat or slow down, directions, prices, ordering and the check ([Speaking Brazilian](https://www.speakingbrazilian.com/survival-phrases/), [StoryLearning](https://storylearning.com/learn/portuguese/portuguese-tips/brazilian-portuguese-phrases)).

**Limits.** The ranking counts single words, not phrases, and subtitles are scripted. The word "pix" ranks low because the list is from 2018, before Pix existed. Choosing the phrases and ordering the decks was a judgment made from this evidence. A native speaker has not reviewed them.

## Result

| | Before | Now |
| --- | --- | --- |
| Lessons / cards | 3 / 6 | 11 / 66 |
| Average answer length | 9.2 words | 4.7 words |
| Answer words in the 2,000 most common | 82% | 91% |
| Answer words in the 5,000 most common | 87% | 96% |

## Rules for new cards

1. The learner's line is something they would say in a normal week, usually 2 to 6 words.
2. Prefer lines that work in many places ("Pode ser", "Só isso, obrigado", "Tô com...").
3. Write how people talk: "tá", "tô", "pra". Accept the full form as a variant.
4. List the other natural replies in `acceptedVariants`, including "obrigada" and digits ("2 pessoas").
5. A curveball goes right after the card it follows.
6. Do not rename or reuse a card `id`: review history is stored by it.

## Audio

New prompts are synthetic, made with [Kokoro-82M](https://github.com/hexgrad/kokoro) (Apache 2.0), voices `pf_dora` and `pm_alex`. Each was transcribed back with Whisper to check that it says the right words. Four original recordings are unchanged: `padaria_01`, `padaria_02`, `farmacia_01`, `farmacia_02`.
