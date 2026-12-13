$ErrorActionPreference = "Stop"
$api = (Get-Content "cards_api.json" -Raw | ConvertFrom-Json).data
$byName = @{}
foreach ($c in $api) { $byName[$c.name] = $c }

$pt = @{
  "Erebus the Underworld Monarch" = "Erebus, o Monarca do Submundo"
  "Ehther the Heavenly Monarch" = "Ehther, o Monarca Celestial"
  "Eidos the Underworld Monarch" = "Eidos, o Monarca do Submundo"
  "Tessera the Primal Squire" = "Tessera, a Escudeira Primordial"
  "Edea the Heavenly Squire" = "Edea, a Escudeira Celestial"
  "Eidos the Underworld Squire" = "Eidos, o Escudeiro do Submundo"
  "Majesty's Fiend" = "Demônio da Sua Majestade"
  "Vanity's Fiend" = "Demônio da Vaidade"
  "Kuraz the Light Monarch" = "Kuraz, o Monarca da Luz"
  "Caius the Shadow Monarch" = "Caius, o Monarca das Sombras"
  "Caius the Mega Monarch" = "Caius, o Mega Monarca"
  "Zaborg the Mega Monarch" = "Zaborg, o Mega Monarca"
  "Zaborg the Thunder Monarch" = "Zaborg, o Monarca do Trovão"
  "Raiza the Mega Monarch" = "Raiza, o Mega Monarca"
  "Pantheism of the Monarchs" = "Panteísmo dos Monarcas"
  "Tenacity of the Monarchs" = "Tenacidade dos Monarcas"
  "The Monarchs Masterplan" = "O Plano Principal dos Monarcas"
  "The Monarchs Revolt" = "A Revolta dos Monarcas"
  "The Monarchs Stormforth" = "A Tempestade dos Monarcas"
  "Domain of the True Monarchs" = "Domínio dos Verdadeiros Monarcas"
  "Return of the Monarchs" = "Retorno dos Monarcas"
  "March of the Monarchs" = "Marcha dos Monarcas"
  "The Prime Monarch" = "O Monarca Primordial"
  "The Monarchs Erupt" = "A Erupção dos Monarcas"
  "Monarchic Perfection" = "Perfeição Monárquica"
  "Frost Blast of the Monarchs" = "Explosão Gélida dos Monarcas"
  "Spell Card `"Soul Exchange`"" = "Card de Magia `"Troca de Almas`""
  "Droll & Lock Bird" = "Droll & Pássaro Tranca"
  "Ash Blossom & Joyous Spring" = "Flor de Cinzas & Primavera Alegre"
  "Effect Veiler" = "Anulador de Efeitos"
  "Infinite Impermanence" = "Impermanência Infinita"
  "Cosmic Cyclone" = "Ciclone Cósmico"
  "Mystical Space Typhoon" = "Tufão Espacial Místico"
  "Forbidden Droplet" = "Gotícula Proibida"
  "Evenly Matched" = "Empate Técnico"
  "There Can Be Only One" = "Só Pode Haver Um"
  "Summon Limit" = "Limite de Invocação"
  "Lightning Storm" = "Tempestade Relâmpago"
  "Dark Ruler No More" = "Não Mais o Senhor das Trevas"
  "Escalation of the Monarchs" = "Escalada dos Monarcas"
  "Strike of the Monarchs" = "Golpe dos Monarcas"
  "Thestalos the Mega Monarch" = "Thestalos, o Mega Monarca"
  "Demiurge Ema" = "Demiurgo Ema"
  "Photon Emperor" = "Imperador Fóton"
  "Steel-Stringed Sacrifice" = "Sacrifício de Cordas de Aço"
  "Nibiru, the Primal Being" = "Nibiru, o Ser Primordial"
  "Number 90: Galaxy-Eyes Photon Lord" = "Número 90"
  "Divine Arsenal AA-ZEUS - Sky Thunder" = "Zeus"
  "S:P Little Knight" = "S:P"
  "I:P Masquerena" = "I:P"
  "Accesscode Talker" = "Accesscode"
}

function CardObj($name, $qty, $role) {
  $c = $byName[$name]
  if (-not $c) { throw "missing $name" }
  $namePt = if ($pt.ContainsKey($name)) { $pt[$name] } else { $name }
  return [ordered]@{
    qty = [int]$qty; name = $name; namePt = $namePt; id = $c.id; type = $c.type
    frameType = $c.frameType; desc = $c.desc; atk = $c.atk; def = $c.def; level = $c.level
    attribute = $c.attribute; race = $c.race; role = $role; image = "images/$($c.id).jpg"
  }
}

function SideCard($name, $qty, $role, $when, $how, $vs, $outHint) {
  $b = CardObj $name $qty $role
  $b["when"] = $when
  $b["how"] = $how
  $b["vs"] = $vs
  $b["outHint"] = $outHint
  return $b
}

function Plan($title, $summary, $out, $inn) {
  return [pscustomobject]@{ title = $title; summary = $summary; out = @($out); inn = @($inn) }
}

function Line($name, $namePt, $qty, $why) {
  return [pscustomobject]@{ name = $name; namePt = $namePt; qty = $qty; why = $why }
}

function CountQty($arr) {
  return ($arr | ForEach-Object { $_.qty } | Measure-Object -Sum).Sum
}

function ShopItem($name, $qty, $priority, $why, $group) {
  $c = $byName[$name]
  if (-not $c) { throw "shop $name" }
  $namePt = if ($pt.ContainsKey($name)) { $pt[$name] } else { $name }
  return [ordered]@{
    qty = [int]$qty; need = [int]$qty; name = $name; namePt = $namePt; id = $c.id
    type = $c.type; priority = $priority; group = $group; why = $why
    image = "images/$($c.id).jpg"; substitutes = @(); noGoodSub = $false
  }
}

function MakeSub($name, $note, $ownedSet) {
  $c = $byName[$name]
  if (-not $c) { return $null }
  $namePt = if ($pt.ContainsKey($name)) { $pt[$name] } else { $name }
  return [pscustomobject]@{
    name = $name; namePt = $namePt; id = $c.id; image = "images/$($c.id).jpg"
    owned = [bool]$ownedSet.Contains($name); note = $note
  }
}

$ownedSet = [System.Collections.Generic.HashSet[string]]::new()
@(
  "Caius the Shadow Monarch", "Vanity's Fiend", "Edea the Heavenly Squire", "Ehther the Heavenly Monarch",
  "Eidos the Underworld Monarch", "Eidos the Underworld Squire", "Erebus the Underworld Monarch",
  "Tessera the Primal Squire", "Zaborg the Thunder Monarch", "Domain of the True Monarchs",
  "The Monarchs Stormforth", "Pantheism of the Monarchs", "Spell Card `"Soul Exchange`"", "Tenacity of the Monarchs",
  "The Monarchs Masterplan", "The Monarchs Revolt", "The Monarchs Erupt", "The Prime Monarch", "Majesty's Fiend",
  "Frost Blast of the Monarchs", "Kuraz the Light Monarch", "March of the Monarchs", "Monarchic Perfection",
  "Return of the Monarchs", "Zaborg the Mega Monarch",
  "Droll & Lock Bird", "Ash Blossom & Joyous Spring", "Effect Veiler", "Infinite Impermanence",
  "Cosmic Cyclone", "Mystical Space Typhoon", "Forbidden Droplet", "Raiza the Mega Monarch", "Caius the Mega Monarch"
) | ForEach-Object { [void]$ownedSet.Add($_) }

$prev = (Get-Content "deck-data.js" -Raw) -replace '^window.MONARCA_DECK\s*=\s*', '' -replace ';\s*$', '' | ConvertFrom-Json
$meu = $prev.versions | Where-Object id -eq "meu"
$domain = $prev.versions | Where-Object id -eq "domain"
$ema = $prev.versions | Where-Object id -eq "ema"

$final = [ordered]@{
  id = "final"
  title = "Minha versão final"
  subtitle = "Inventário atualizado · HTs + Megas"
  format = "TCG Advanced · Extra vazio"
  plan = "Domain no main. Side com Droll/Ash/Imperm/Droplet/Cosmic + Zaborg/Raiza/Caius Mega."
  notes = @(
    "Qtds assumidas no side: 1 Droll (Limited), 2 Ash, 2 Imperm, 1 Droplet, 1 Cosmic, 1 de cada Mega, 1 Kuraz, 2 Soul Exchange.",
    "Você também tem Veiler e MST de reserva (não entraram no side 15 para não inflar).",
    "Arquivo: Monarca-final.ydk"
  )
  main = @(
    (CardObj "Erebus the Underworld Monarch" 2 "boss"),
    (CardObj "Ehther the Heavenly Monarch" 2 "boss"),
    (CardObj "Eidos the Underworld Monarch" 2 "new"),
    (CardObj "Caius the Shadow Monarch" 1 "boss"),
    (CardObj "Zaborg the Thunder Monarch" 1 "boss"),
    (CardObj "Vanity's Fiend" 2 "lock"),
    (CardObj "Majesty's Fiend" 1 "lock"),
    (CardObj "Tessera the Primal Squire" 3 "new"),
    (CardObj "Edea the Heavenly Squire" 3 "engine"),
    (CardObj "Eidos the Underworld Squire" 2 "engine"),
    (CardObj "Pantheism of the Monarchs" 3 "engine"),
    (CardObj "Tenacity of the Monarchs" 3 "engine"),
    (CardObj "The Monarchs Masterplan" 3 "new"),
    (CardObj "The Monarchs Revolt" 3 "new"),
    (CardObj "The Monarchs Stormforth" 2 "removal"),
    (CardObj "Domain of the True Monarchs" 2 "lock"),
    (CardObj "Return of the Monarchs" 1 "engine"),
    (CardObj "March of the Monarchs" 1 "protect"),
    (CardObj "The Prime Monarch" 1 "engine"),
    (CardObj "The Monarchs Erupt" 1 "lock"),
    (CardObj "Monarchic Perfection" 1 "new")
  )
  extra = @()
  side = @(
    (SideCard "Droll & Lock Bird" 1 "handtrap" "Limited 1 — Ir 1º e Ir 2º vs decks de muita busca." "Depois da 2ª add do oponente no turno dele: ative. Ele não adiciona mais cartas até o fim do turno." "Combo / search-heavy (quase todo meta)." "Entra 1 (Limited)."),
    (SideCard "Ash Blossom & Joyous Spring" 2 "handtrap" "Ir 2º; Ir 1º se sobrar slot." "Negue o starter/busca mais importante. Não gaste em busca fraca." "Qualquer engine com ponto único de busca." "Prioridade Ir 2º."),
    (SideCard "Infinite Impermanence" 2 "handtrap" "Ir 2º vs endboard; também set Ir 1º." "Negue monstro-chave. Em coluna vazia, também nega S/T na coluna." "Bosses, negates, extenders." "Entra Ir 2º no lugar de locks."),
    (SideCard "Forbidden Droplet" 1 "handtrap" "Ir 2º vs board com vários efeitos." "Envie cartas (mesmo tipo) e negue até esse nº de monstros; baixam ATK. Passa por muitos negates." "Boards densos." "Com Imperm no Ir 2º."),
    (SideCard "Cosmic Cyclone" 1 "removal" "Ir 2º / vs Continuous e Field." "Pague 1000: bane 1 Spell/Trap. Melhor que destruir vs GY-triggers." "Floodgates, Field, Continuous." "Substitui Frost Blast."),
    (SideCard "Zaborg the Mega Monarch" 1 "vs-extra" "Ir 1º vs Extra Deck." "Tribute Summon (1 se LIGHT). Destroi monstro e ripa Extra pelo nível." "Synchro/Xyz/Link." "Prioridade Ir 1º vs Extra."),
    (SideCard "Raiza the Mega Monarch" 1 "bounce" "Ir 2º / grind." "Tribute Summon Mega: devolve até 3 cartas do oponente pro deck." "Boards recorrentes, peças que gostam de GY." "Ir 2º ou mirror."),
    (SideCard "Caius the Mega Monarch" 1 "banish" "Vs GY / Escuridão / banimento importa." "Tribute Summon Mega: bane carta(s); bônus vs Dark." "GY engines, Dark decks." "Tech conforme matchup."),
    (SideCard "Kuraz the Light Monarch" 1 "going-2nd" "Ir 2º para limpar 2 cartas." "Tribute Summon: destroi até 2; se monstro, dono compra. Prefira S/T." "Board misto." "Com Soul Exchange."),
    (SideCard "Spell Card `"Soul Exchange`"" 2 "going-2nd" "Ir 2º com monstro inimigo em campo." "Tributa monstro do oponente; Tribute Summon Vanity/Kuraz/Mega/Erebus. Não ataque com esse monstro no turno." "Qualquer board com monstro." "Núcleo Ir 2º.")
  )
}

$final["sideGuide"] = @(
  (Plan "Ir primeiro (vs search / combo)" "Droll é o MVP. Tire break; entre Droll + Megas + Ash." @(
    (Line "The Monarchs Stormforth" "A Tempestade dos Monarcas" 2 "Sem alvo T1"),
    (Line "March of the Monarchs" "Marcha dos Monarcas" 1 "Slot HT"),
    (Line "Caius the Shadow Monarch" "Caius, o Monarca das Sombras" 1 "Slot"),
    (Line "Zaborg the Thunder Monarch" "Zaborg, o Monarca do Trovão" 1 "Slot"),
    (Line "Return of the Monarchs" "Retorno dos Monarcas" 1 "Slot"),
    (Line "Monarchic Perfection" "Perfeição Monárquica" 1 "Slot")
  ) @(
    (Line "Droll & Lock Bird" "Droll & Pássaro Tranca" 1 "Limited 1"),
    (Line "Zaborg the Mega Monarch" "Zaborg, o Mega Monarca" 1 "Hate Extra"),
    (Line "Caius the Mega Monarch" "Caius, o Mega Monarca" 1 "Banimento"),
    (Line "Ash Blossom & Joyous Spring" "Flor de Cinzas & Primavera Alegre" 1 "Ponto-chave"),
    (Line "Raiza the Mega Monarch" "Raiza, o Mega Monarca" 1 "Bounce")
  )),
  (Plan "Ir segundo (padrão)" "Soul Exchange + Ash/Imperm/Droplet. Tire Domain e locks." @(
    (Line "Domain of the True Monarchs" "Domínio dos Verdadeiros Monarcas" 2 "Pior sob board"),
    (Line "The Monarchs Erupt" "A Erupção dos Monarcas" 1 "Setup lento"),
    (Line "Vanity's Fiend" "Demônio da Vaidade" 2 "Difícil sentar"),
    (Line "Majesty's Fiend" "Demônio da Sua Majestade" 1 "Difícil sentar"),
    (Line "March of the Monarchs" "Marcha dos Monarcas" 1 "Prefira interação")
  ) @(
    (Line "Spell Card `"Soul Exchange`"" "Card de Magia `"Troca de Almas`"" 2 "Tributa oponente"),
    (Line "Ash Blossom & Joyous Spring" "Flor de Cinzas & Primavera Alegre" 2 "Corta starter"),
    (Line "Infinite Impermanence" "Impermanência Infinita" 2 "Negate monstro"),
    (Line "Forbidden Droplet" "Gotícula Proibida" 1 "Negate board")
  )),
  (Plan "Ir segundo (vs backrow / control)" "Cosmic + Kuraz + Soul Exchange + Raiza." @(
    (Line "Domain of the True Monarchs" "Domínio dos Verdadeiros Monarcas" 2 "Pior ir 2º"),
    (Line "The Monarchs Erupt" "A Erupção dos Monarcas" 1 "Setup"),
    (Line "Vanity's Fiend" "Demônio da Vaidade" 1 "Slot"),
    (Line "Majesty's Fiend" "Demônio da Sua Majestade" 1 "Slot"),
    (Line "March of the Monarchs" "Marcha dos Monarcas" 1 "Slot"),
    (Line "Monarchic Perfection" "Perfeição Monárquica" 1 "Slot")
  ) @(
    (Line "Spell Card `"Soul Exchange`"" "Card de Magia `"Troca de Almas`"" 2 "Tribute por cima"),
    (Line "Cosmic Cyclone" "Ciclone Cósmico" 1 "Bane backrow"),
    (Line "Kuraz the Light Monarch" "Kuraz, o Monarca da Luz" 1 "Destroi 2"),
    (Line "Raiza the Mega Monarch" "Raiza, o Mega Monarca" 1 "Bounce"),
    (Line "Infinite Impermanence" "Impermanência Infinita" 1 "Negate"),
    (Line "Ash Blossom & Joyous Spring" "Flor de Cinzas & Primavera Alegre" 1 "HT")
  ))
)

$final["mainGuide"] = @(
  [ordered]@{ namePt = "Tessera / Escudeiros"; text = "Fodder e Tribute Summon extra." },
  [ordered]@{ namePt = "Domain + Vanity/Majesty/Erupt"; text = "Plano Ir 1º: trava Extra e efeitos/Special." },
  [ordered]@{ namePt = "Side novo"; text = "Droll/Ash/Imperm/Droplet/Cosmic + 3 Megas — aba Como usar o Side." }
)

foreach ($p in $final.sideGuide) {
  $o = CountQty $p.out
  $i = CountQty $p.inn
  if ($o -ne $i) { throw "Bad plan $($p.title): $o/$i" }
  Write-Host "OK $($p.title): $o"
}
Write-Host "main=$(CountQty $final.main) side=$(CountQty $final.side)"

$shop = @()
$defs = @(
  @{ n = "Evenly Matched"; q = 2; p = 1; w = "Ainda o melhor break Ir 2º (Droplet/SE cobrem parte)"; g = "domain" },
  @{ n = "Lightning Storm"; q = 1; p = 1; w = "Limpa monstros ou backrow; Cosmic/MST cobrem backrow"; g = "domain" },
  @{ n = "There Can Be Only One"; q = 2; p = 1; w = "Floodgate Ir 1º (HTs não substituem 100%)"; g = "domain" },
  @{ n = "Erebus the Underworld Monarch"; q = 1; p = 1; w = "3º Erebus"; g = "domain" },
  @{ n = "Summon Limit"; q = 1; p = 2; w = "Floodgate extra"; g = "domain" },
  @{ n = "Dark Ruler No More"; q = 1; p = 2; w = "Droplet já cobre bastante"; g = "domain" },
  @{ n = "Escalation of the Monarchs"; q = 1; p = 2; w = "Tribute no turno deles"; g = "domain" },
  @{ n = "Strike of the Monarchs"; q = 1; p = 2; w = "Baixa prioridade — você tem Imperm/Veiler/Droplet"; g = "domain" },
  @{ n = "Thestalos the Mega Monarch"; q = 1; p = 2; w = "Hand rip (você já tem 3 Megas)"; g = "domain" },
  @{ n = "Demiurge Ema"; q = 3; p = 3; w = "Linha Ema"; g = "ema" },
  @{ n = "Photon Emperor"; q = 2; p = 3; w = "Combo Ema"; g = "ema" },
  @{ n = "Steel-Stringed Sacrifice"; q = 1; p = 3; w = "Engine Ema"; g = "ema" },
  @{ n = "Nibiru, the Primal Being"; q = 1; p = 3; w = "Side Ema"; g = "ema" },
  @{ n = "Number 90: Galaxy-Eyes Photon Lord"; q = 1; p = 3; w = "Extra Ema"; g = "ema" },
  @{ n = "Divine Arsenal AA-ZEUS - Sky Thunder"; q = 1; p = 3; w = "Extra Ema"; g = "ema" },
  @{ n = "S:P Little Knight"; q = 1; p = 3; w = "Extra Ema"; g = "ema" },
  @{ n = "I:P Masquerena"; q = 1; p = 3; w = "Extra Ema"; g = "ema" },
  @{ n = "Accesscode Talker"; q = 1; p = 3; w = "Extra Ema"; g = "ema" }
)

$subFor = @{
  "Evenly Matched" = @(
    (MakeSub "Spell Card `"Soul Exchange`"" "Você tem" $ownedSet),
    (MakeSub "Forbidden Droplet" "Você tem" $ownedSet),
    (MakeSub "Kuraz the Light Monarch" "Você tem" $ownedSet),
    (MakeSub "Raiza the Mega Monarch" "Você tem" $ownedSet)
  )
  "Lightning Storm" = @(
    (MakeSub "Cosmic Cyclone" "Você tem" $ownedSet),
    (MakeSub "Mystical Space Typhoon" "Você tem" $ownedSet),
    (MakeSub "Frost Blast of the Monarchs" "Você tem" $ownedSet),
    (MakeSub "Kuraz the Light Monarch" "Você tem" $ownedSet)
  )
  "There Can Be Only One" = @(
    (MakeSub "Vanity's Fiend" "Você tem" $ownedSet),
    (MakeSub "Majesty's Fiend" "Você tem" $ownedSet),
    (MakeSub "Droll & Lock Bird" "Você tem" $ownedSet)
  )
  "Erebus the Underworld Monarch" = @(
    (MakeSub "Ehther the Heavenly Monarch" "Você tem" $ownedSet),
    (MakeSub "Kuraz the Light Monarch" "Você tem" $ownedSet)
  )
  "Dark Ruler No More" = @(
    (MakeSub "Forbidden Droplet" "Você tem" $ownedSet),
    (MakeSub "Infinite Impermanence" "Você tem" $ownedSet)
  )
  "Strike of the Monarchs" = @(
    (MakeSub "Infinite Impermanence" "Você tem" $ownedSet),
    (MakeSub "Effect Veiler" "Você tem" $ownedSet),
    (MakeSub "Forbidden Droplet" "Você tem" $ownedSet)
  )
  "Summon Limit" = @(
    (MakeSub "Vanity's Fiend" "Você tem" $ownedSet),
    (MakeSub "Droll & Lock Bird" "Você tem" $ownedSet)
  )
  "Escalation of the Monarchs" = @(
    (MakeSub "Tessera the Primal Squire" "Você tem" $ownedSet),
    (MakeSub "The Prime Monarch" "Você tem" $ownedSet)
  )
  "Thestalos the Mega Monarch" = @(
    (MakeSub "Zaborg the Mega Monarch" "Você tem" $ownedSet),
    (MakeSub "Raiza the Mega Monarch" "Você tem" $ownedSet),
    (MakeSub "Caius the Mega Monarch" "Você tem" $ownedSet)
  )
}

foreach ($d in $defs) {
  $item = ShopItem $d.n $d.q $d.p $d.w $d.g
  if ($subFor.ContainsKey($d.n)) {
    $item.substitutes = @($subFor[$d.n] | Where-Object { $_ })
  }
  $shop += $item
}

$payload = [ordered]@{
  brand = "Monarca 2026"
  inventoryNote = "Você TEM: Droll, Ash, Veiler, Imperm, Cosmic, MST, Droplet, Zaborg/Raiza/Caius Mega. Ainda faltam: Evenly, Lightning Storm, TCBOO, 3º Erebus."
  shop = $shop
  versions = @($final, $meu, $domain, $ema)
}

[System.IO.File]::WriteAllText(
  (Join-Path (Get-Location) "deck-data.js"),
  "window.MONARCA_DECK = $($payload | ConvertTo-Json -Depth 18);`n",
  [System.Text.UTF8Encoding]::new($false)
)

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine("#created by final")
[void]$sb.AppendLine("#main")
foreach ($c in $final.main) { for ($i = 0; $i -lt $c.qty; $i++) { [void]$sb.AppendLine([string]$c.id) } }
[void]$sb.AppendLine("#extra")
[void]$sb.AppendLine("!side")
foreach ($c in $final.side) { for ($i = 0; $i -lt $c.qty; $i++) { [void]$sb.AppendLine([string]$c.id) } }
[System.IO.File]::WriteAllText((Join-Path (Get-Location) "Monarca-final.ydk"), $sb.ToString(), [System.Text.UTF8Encoding]::new($false))

Write-Host "DONE shop=$($shop.Count)"
