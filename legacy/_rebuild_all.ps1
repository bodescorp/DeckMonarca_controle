$ErrorActionPreference = "Stop"
$api = (Get-Content "cards_api.json" -Raw | ConvertFrom-Json).data
$byName = @{}
$byId = @{}
foreach ($c in $api) { $byName[$c.name] = $c; $byId[[int]$c.id] = $c }

# Ensure critical cards exist
$ensure = @(
  "Landrobe the Rock Vassal", "Thestalos the Mega Monarch", "Demiurge Ema", "Photon Emperor",
  "Steel-Stringed Sacrifice", "Evenly Matched", "Lightning Storm", "There Can Be Only One",
  "Summon Limit", "Dark Ruler No More", "Escalation of the Monarchs", "Strike of the Monarchs",
  "Number 90: Galaxy-Eyes Photon Lord", "Number 38: Hope Harbinger Dragon Titanic Galaxy",
  "Divine Arsenal AA-ZEUS - Sky Thunder", "Dingirsu, the Orcust of the Evening Star",
  "Coach King Giantrainer", "Super Starslayer TY-PHON - Sky Crisis", "Number 97: Draglubion",
  "Number 100: Numeron Dragon", "Galaxy-Eyes Cipher Dragon", "S:P Little Knight", "I:P Masquerena",
  "Underworld Goddess of the Closed World", "Accesscode Talker", "Salamangreat Almiraj",
  "Hieratic Seal of the Heavenly Spheres", "Nibiru, the Primal Being"
)
$missingApi = @($ensure | Where-Object { -not $byName.ContainsKey($_) })
if ($missingApi.Count -gt 0) {
  $url = "https://db.ygoprodeck.com/api/v7/cardinfo.php?name=" + [uri]::EscapeDataString(($missingApi -join "|"))
  $resp = Invoke-RestMethod -Uri $url
  foreach ($c in $resp.data) {
    $byName[$c.name] = $c
    $byId[[int]$c.id] = $c
    $out = "images\$($c.id).jpg"
    if (-not (Test-Path $out)) {
      Invoke-WebRequest -Uri "https://images.ygoprodeck.com/images/cards_small/$($c.id).jpg" -OutFile $out -UseBasicParsing
      Start-Sleep -Milliseconds 40
    }
  }
  $map = @{}
  foreach ($c in $api) { $map[$c.name] = $c }
  foreach ($c in $resp.data) { $map[$c.name] = $c }
  @{ data = @($map.Values) } | ConvertTo-Json -Depth 12 -Compress | Set-Content "cards_api.json" -Encoding UTF8
}

$pt = @{
  "Erebus the Underworld Monarch" = "Erebus, o Monarca do Submundo"
  "Ehther the Heavenly Monarch" = "Ehther, o Monarca Celestial"
  "Eidos the Underworld Monarch" = "Eidos, o Monarca do Submundo"
  "Tessera the Primal Squire" = "Tessera, a Escudeira Primordial"
  "Edea the Heavenly Squire" = "Edea, a Escudeira Celestial"
  "Eidos the Underworld Squire" = "Eidos, o Escudeiro do Submundo"
  "Landrobe the Rock Vassal" = "Landrobe, o Vassalo da Rocha"
  "Majesty's Fiend" = "Demônio da Sua Majestade"
  "Vanity's Fiend" = "Demônio da Vaidade"
  "Kuraz the Light Monarch" = "Kuraz, o Monarca da Luz"
  "Caius the Shadow Monarch" = "Caius, o Monarca das Sombras"
  "Caius the Mega Monarch" = "Caius, o Mega Monarca"
  "Zaborg the Mega Monarch" = "Zaborg, o Mega Monarca"
  "Zaborg the Thunder Monarch" = "Zaborg, o Monarca do Trovão"
  "Raiza the Mega Monarch" = "Raiza, o Mega Monarca"
  "Thestalos the Mega Monarch" = "Thestalos, o Mega Monarca"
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
  "Demiurge Ema" = "Demiurgo Ema"
  "Photon Emperor" = "Imperador Fóton"
  "Steel-Stringed Sacrifice" = "Sacrifício de Cordas de Aço"
  "Nibiru, the Primal Being" = "Nibiru, o Ser Primordial"
  "Number 90: Galaxy-Eyes Photon Lord" = "Número 90: Senhor Fóton de Olhos de Galáxia"
  "Number 38: Hope Harbinger Dragon Titanic Galaxy" = "Número 38"
  "Divine Arsenal AA-ZEUS - Sky Thunder" = "Arsenal Divino AA-ZEUS"
  "Dingirsu, the Orcust of the Evening Star" = "Dingirsu"
  "Coach King Giantrainer" = "Giantrainer"
  "Super Starslayer TY-PHON - Sky Crisis" = "TY-PHON"
  "Number 97: Draglubion" = "Draglubion"
  "Number 100: Numeron Dragon" = "Numeron Dragon"
  "Galaxy-Eyes Cipher Dragon" = "Cipher Dragon"
  "S:P Little Knight" = "S:P Pequena Cavaleira"
  "I:P Masquerena" = "I:P Masquerena"
  "Underworld Goddess of the Closed World" = "Deusa do Submundo"
  "Accesscode Talker" = "Accesscode Talker"
  "Salamangreat Almiraj" = "Salamangreat Almiraj"
  "Hieratic Seal of the Heavenly Spheres" = "Selo Hierático"
}

function N($name) { if ($pt.ContainsKey($name)) { $pt[$name] } else { $name } }
function Card($name, $qty, $role) {
  $c = $byName[$name]
  if (-not $c) { throw "Missing $name" }
  return [ordered]@{
    qty = [int]$qty; name = $name; namePt = (N $name); id = $c.id; type = $c.type
    frameType = $c.frameType; desc = $c.desc; atk = $c.atk; def = $c.def; level = $c.level
    attribute = $c.attribute; race = $c.race; role = $role; image = "images/$($c.id).jpg"
  }
}
function Side($name, $qty, $role, $when, $how, $vs, $outHint) {
  $b = Card $name $qty $role
  $b.when = $when; $b.how = $how; $b.vs = $vs; $b.outHint = $outHint
  return $b
}
function Plan($title, $summary, $out, $inn) {
  return [pscustomobject]@{ title = $title; summary = $summary; out = @($out); inn = @($inn) }
}
function Line($name, $qty, $why) {
  return [pscustomobject]@{ name = $name; namePt = (N $name); qty = $qty; why = $why }
}
function CountQty($a) { ($a | ForEach-Object { $_.qty } | Measure-Object -Sum).Sum }
function WriteYdk($path, $main, $extra, $side) {
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.AppendLine("#created by monarca")
  [void]$sb.AppendLine("#main")
  foreach ($c in $main) { for ($i = 0; $i -lt $c.qty; $i++) { [void]$sb.AppendLine([string]$c.id) } }
  [void]$sb.AppendLine("#extra")
  foreach ($c in $extra) { for ($i = 0; $i -lt $c.qty; $i++) { [void]$sb.AppendLine([string]$c.id) } }
  [void]$sb.AppendLine("!side")
  foreach ($c in $side) { for ($i = 0; $i -lt $c.qty; $i++) { [void]$sb.AppendLine([string]$c.id) } }
  [System.IO.File]::WriteAllText($path, $sb.ToString(), [System.Text.UTF8Encoding]::new($false))
}

# Owned
$owned = @{
  "Caius the Shadow Monarch" = 1; "Vanity's Fiend" = 3; "Edea the Heavenly Squire" = 3
  "Ehther the Heavenly Monarch" = 3; "Eidos the Underworld Monarch" = 3; "Eidos the Underworld Squire" = 2
  "Erebus the Underworld Monarch" = 2; "Tessera the Primal Squire" = 3; "Zaborg the Thunder Monarch" = 1
  "Domain of the True Monarchs" = 3; "The Monarchs Stormforth" = 3; "Pantheism of the Monarchs" = 3
  "Spell Card `"Soul Exchange`"" = 3; "Tenacity of the Monarchs" = 3; "The Monarchs Masterplan" = 3
  "The Monarchs Revolt" = 3; "The Monarchs Erupt" = 1; "The Prime Monarch" = 1; "Majesty's Fiend" = 3
  "Frost Blast of the Monarchs" = 1; "Kuraz the Light Monarch" = 1; "March of the Monarchs" = 1
  "Monarchic Perfection" = 1; "Return of the Monarchs" = 1; "Zaborg the Mega Monarch" = 1
  "Raiza the Mega Monarch" = 1; "Caius the Mega Monarch" = 1; "Landrobe the Rock Vassal" = 1
  "Droll & Lock Bird" = 3; "Ash Blossom & Joyous Spring" = 3; "Effect Veiler" = 3
  "Infinite Impermanence" = 3; "Cosmic Cyclone" = 2; "Mystical Space Typhoon" = 2; "Forbidden Droplet" = 2
}
function Own($n) { if ($owned.ContainsKey($n)) { [int]$owned[$n] } else { 0 } }

# --- FINAL ---
$finalMain = @(
  (Card "Erebus the Underworld Monarch" 2 "boss"), (Card "Ehther the Heavenly Monarch" 2 "boss"),
  (Card "Eidos the Underworld Monarch" 2 "new"), (Card "Caius the Shadow Monarch" 1 "boss"),
  (Card "Zaborg the Thunder Monarch" 1 "boss"), (Card "Vanity's Fiend" 2 "lock"),
  (Card "Majesty's Fiend" 1 "lock"), (Card "Tessera the Primal Squire" 3 "new"),
  (Card "Edea the Heavenly Squire" 3 "engine"), (Card "Eidos the Underworld Squire" 2 "engine"),
  (Card "Landrobe the Rock Vassal" 1 "engine"), (Card "Pantheism of the Monarchs" 3 "engine"),
  (Card "Tenacity of the Monarchs" 3 "engine"), (Card "The Monarchs Masterplan" 3 "new"),
  (Card "The Monarchs Revolt" 3 "new"), (Card "The Monarchs Stormforth" 2 "removal"),
  (Card "Domain of the True Monarchs" 2 "lock"), (Card "Return of the Monarchs" 1 "engine"),
  (Card "The Prime Monarch" 1 "engine"), (Card "The Monarchs Erupt" 1 "lock"),
  (Card "Monarchic Perfection" 1 "new")
)
$finalSide = @(
  (Side "Droll & Lock Bird" 1 "handtrap" "Limited 1 — Ir 1º/2º vs search." "Após a 2ª add do oponente: trava adds pelo resto do turno." "Combo search-heavy." "Entra 1 (Limited)."),
  (Side "Ash Blossom & Joyous Spring" 2 "handtrap" "Ir 2º; Ir 1º se sobrar." "Negue o starter." "Engines com busca-chave." "Prioridade Ir 2º."),
  (Side "Infinite Impermanence" 2 "handtrap" "Ir 2º / set Ir 1º." "Negue monstro-chave." "Endboards." "No lugar de locks Ir 2º."),
  (Side "Forbidden Droplet" 1 "handtrap" "Ir 2º vs board denso." "Envie cartas e negue monstros; passa por negate." "Boards cheios." "Com Imperm."),
  (Side "Cosmic Cyclone" 1 "removal" "Ir 2º vs Continuous/Field." "Bane 1 S/T pagando 1000." "Floodgates." "Substitui Frost Blast."),
  (Side "Zaborg the Mega Monarch" 1 "vs-extra" "Ir 1º vs Extra." "Tribute Mega: rip Extra." "ED decks." "Prioridade Ir 1º."),
  (Side "Raiza the Mega Monarch" 1 "bounce" "Ir 2º / grind." "Devolve cartas pro deck." "GY decks." "Ir 2º."),
  (Side "Caius the Mega Monarch" 1 "banish" "Vs GY/Dark." "Bane carta(s)." "GY engines." "Tech."),
  (Side "Kuraz the Light Monarch" 1 "going-2nd" "Ir 2º." "Destroi até 2." "Board misto." "Com Soul Exchange."),
  (Side "Spell Card `"Soul Exchange`"" 2 "going-2nd" "Ir 2º." "Tributa monstro inimigo." "Board com monstro." "Núcleo Ir 2º.")
)
$final = [ordered]@{
  id = "final"; title = "Minha versão final"; subtitle = "Lista oficial · inventário atual"
  format = "TCG Advanced · Extra vazio"
  plan = "Domain + locks. Side com HTs e Megas. Landrobe no main."
  notes = @("Jogável agora.", "Pendente compra: Thestalos Mega, Evenly, LS, TCBOO, 3º Erebus.", "Arquivo Monarca-final.ydk")
  main = $finalMain; extra = @(); side = $finalSide
  sideGuide = @(
    (Plan "Ir primeiro (vs search)" "Droll + Megas. Landrobe sai." @(
      (Line "The Monarchs Stormforth" 2 "Sem alvo T1"), (Line "Landrobe the Rock Vassal" 1 "Precisa monstro inimigo"),
      (Line "Caius the Shadow Monarch" 1 "Slot"), (Line "Zaborg the Thunder Monarch" 1 "Slot"),
      (Line "Return of the Monarchs" 1 "Slot"), (Line "Monarchic Perfection" 1 "Slot")
    ) @(
      (Line "Droll & Lock Bird" 1 "Limited 1"), (Line "Zaborg the Mega Monarch" 1 "Hate Extra"),
      (Line "Caius the Mega Monarch" 1 "Banimento"), (Line "Ash Blossom & Joyous Spring" 1 "Starter"),
      (Line "Raiza the Mega Monarch" 1 "Bounce")
    )),
    (Plan "Ir segundo (padrão)" "SE + Ash/Imperm/Droplet." @(
      (Line "Domain of the True Monarchs" 2 "Pior sob board"), (Line "The Monarchs Erupt" 1 "Setup"),
      (Line "Vanity's Fiend" 2 "Difícil sentar"), (Line "Majesty's Fiend" 1 "Difícil sentar"),
      (Line "Return of the Monarchs" 1 "Slot")
    ) @(
      (Line "Spell Card `"Soul Exchange`"" 2 "Tribute"), (Line "Ash Blossom & Joyous Spring" 2 "Starter"),
      (Line "Infinite Impermanence" 2 "Negate"), (Line "Forbidden Droplet" 1 "Board")
    )),
    (Plan "Ir segundo (vs backrow)" "Cosmic + Kuraz + Raiza." @(
      (Line "Domain of the True Monarchs" 2 "Pior"), (Line "The Monarchs Erupt" 1 "Setup"),
      (Line "Vanity's Fiend" 1 "Slot"), (Line "Majesty's Fiend" 1 "Slot"),
      (Line "Return of the Monarchs" 1 "Slot"), (Line "Monarchic Perfection" 1 "Slot")
    ) @(
      (Line "Spell Card `"Soul Exchange`"" 2 "Tribute"), (Line "Cosmic Cyclone" 1 "Backrow"),
      (Line "Kuraz the Light Monarch" 1 "Destroi 2"), (Line "Raiza the Mega Monarch" 1 "Bounce"),
      (Line "Infinite Impermanence" 1 "Negate"), (Line "Ash Blossom & Joyous Spring" 1 "HT")
    ))
  )
  pendingSide = @(
    [ordered]@{
      name = "Thestalos the Mega Monarch"; namePt = (N "Thestalos the Mega Monarch"); qty = 1
      image = "images/$($byName['Thestalos the Mega Monarch'].id).jpg"
      when = "Após comprar: Ir 1º grind / hand rip."
      how = "Tribute Mega: descarta da mão do oponente."
      vs = "Combo / mãos grandes."
      swapHint = "No Ir 1º pode entrar no lugar de 1 Ash."
    }
  )
  mainGuide = @(
    [ordered]@{ namePt = "Landrobe"; text = "Ir 2º: SS virando monstro BD; Tributado recupera escudeiro." },
    [ordered]@{ namePt = "Domain + locks"; text = "Plano Ir 1º." },
    [ordered]@{ namePt = "Side"; text = "Droll/Ash/Imperm/Droplet/Cosmic + 3 Megas." }
  )
}

# --- MEU YDK ---
$meuMain = @(
  (Card "Caius the Shadow Monarch" 1 "boss"), (Card "Vanity's Fiend" 1 "lock"),
  (Card "Edea the Heavenly Squire" 3 "engine"), (Card "Ehther the Heavenly Monarch" 2 "boss"),
  (Card "Eidos the Underworld Monarch" 3 "new"), (Card "Eidos the Underworld Squire" 2 "engine"),
  (Card "Erebus the Underworld Monarch" 2 "boss"), (Card "Tessera the Primal Squire" 3 "new"),
  (Card "Zaborg the Thunder Monarch" 1 "boss"), (Card "Domain of the True Monarchs" 3 "lock"),
  (Card "The Monarchs Stormforth" 3 "removal"), (Card "Pantheism of the Monarchs" 3 "engine"),
  (Card "Spell Card `"Soul Exchange`"" 2 "removal"), (Card "Tenacity of the Monarchs" 3 "engine"),
  (Card "The Monarchs Masterplan" 3 "new"), (Card "The Monarchs Revolt" 3 "new"),
  (Card "The Monarchs Erupt" 1 "lock"), (Card "The Prime Monarch" 1 "engine")
)
$meuSide = @(
  (Card "Majesty's Fiend" 3 "lock"), (Card "Vanity's Fiend" 2 "lock"),
  (Card "Ehther the Heavenly Monarch" 1 "boss"), (Card "Frost Blast of the Monarchs" 1 "removal"),
  (Card "Kuraz the Light Monarch" 1 "going-2nd"), (Card "March of the Monarchs" 1 "protect"),
  (Card "Monarchic Perfection" 1 "new"), (Card "Return of the Monarchs" 1 "engine"),
  (Card "Spell Card `"Soul Exchange`"" 1 "removal"), (Card "Zaborg the Mega Monarch" 1 "vs-extra")
)
$meu = [ordered]@{
  id = "meu"; title = "Minha versão (YDK)"; subtitle = "Monarca.ydk original"
  format = "TCG Advanced · Extra vazio"; plan = "Lista original do arquivo."; notes = @("Sem ajustes.")
  main = $meuMain; extra = @(); side = $meuSide; sideGuide = $final.sideGuide
}

# --- DOMAIN ---
$domainMain = @(
  (Card "Erebus the Underworld Monarch" 3 "boss"), (Card "Ehther the Heavenly Monarch" 3 "boss"),
  (Card "Eidos the Underworld Monarch" 2 "new"), (Card "Majesty's Fiend" 1 "lock"),
  (Card "Vanity's Fiend" 2 "lock"), (Card "Tessera the Primal Squire" 3 "new"),
  (Card "Edea the Heavenly Squire" 3 "engine"), (Card "Eidos the Underworld Squire" 2 "engine"),
  (Card "Pantheism of the Monarchs" 3 "engine"), (Card "Tenacity of the Monarchs" 3 "engine"),
  (Card "The Monarchs Masterplan" 3 "new"), (Card "The Monarchs Revolt" 3 "new"),
  (Card "The Monarchs Stormforth" 3 "removal"), (Card "Domain of the True Monarchs" 2 "lock"),
  (Card "Return of the Monarchs" 1 "engine"), (Card "The Prime Monarch" 1 "engine"),
  (Card "The Monarchs Erupt" 1 "lock"), (Card "Monarchic Perfection" 1 "new")
)
$domainSide = @(
  (Card "Zaborg the Mega Monarch" 1 "vs-extra"), (Card "Thestalos the Mega Monarch" 1 "handrip"),
  (Card "Raiza the Mega Monarch" 1 "bounce"), (Card "Kuraz the Light Monarch" 1 "going-2nd"),
  (Card "Caius the Mega Monarch" 1 "banish"), (Card "Majesty's Fiend" 1 "lock"),
  (Card "Strike of the Monarchs" 1 "negate"), (Card "Escalation of the Monarchs" 1 "going-1st"),
  (Card "Evenly Matched" 2 "going-2nd"), (Card "There Can Be Only One" 2 "floodgate"),
  (Card "Summon Limit" 1 "floodgate"), (Card "Lightning Storm" 1 "going-2nd"),
  (Card "Dark Ruler No More" 1 "going-2nd")
)
$domain = [ordered]@{
  id = "domain"; title = "Domain inicial"; subtitle = "Primeira lista Domain"
  format = "TCG Advanced · Extra vazio"; plan = "Lista alvo Domain."; notes = @("Várias cartas em Compras.")
  main = $domainMain; extra = @(); side = $domainSide
}

# --- EMA ---
$emaMain = @(
  (Card "Demiurge Ema" 3 "new"), (Card "Photon Emperor" 2 "new"),
  (Card "Erebus the Underworld Monarch" 2 "boss"), (Card "Ehther the Heavenly Monarch" 2 "boss"),
  (Card "Zaborg the Mega Monarch" 2 "boss"), (Card "Eidos the Underworld Monarch" 2 "new"),
  (Card "Majesty's Fiend" 1 "lock"), (Card "Tessera the Primal Squire" 3 "new"),
  (Card "Edea the Heavenly Squire" 2 "engine"), (Card "Eidos the Underworld Squire" 2 "engine"),
  (Card "Steel-Stringed Sacrifice" 1 "engine"), (Card "Pantheism of the Monarchs" 3 "engine"),
  (Card "Tenacity of the Monarchs" 3 "engine"), (Card "The Monarchs Masterplan" 3 "new"),
  (Card "The Monarchs Revolt" 3 "new"), (Card "The Monarchs Stormforth" 2 "removal"),
  (Card "Strike of the Monarchs" 1 "negate"), (Card "Return of the Monarchs" 1 "engine"),
  (Card "The Prime Monarch" 1 "engine"), (Card "Monarchic Perfection" 1 "new")
)
$emaExtra = @(
  (Card "Number 90: Galaxy-Eyes Photon Lord" 1 "rank8"),
  (Card "Number 38: Hope Harbinger Dragon Titanic Galaxy" 1 "rank8"),
  (Card "Divine Arsenal AA-ZEUS - Sky Thunder" 1 "rank8"),
  (Card "Dingirsu, the Orcust of the Evening Star" 1 "rank8"),
  (Card "Coach King Giantrainer" 1 "rank8"),
  (Card "Super Starslayer TY-PHON - Sky Crisis" 1 "rank8"),
  (Card "Number 97: Draglubion" 1 "rank8"),
  (Card "Number 100: Numeron Dragon" 1 "rank8"),
  (Card "Galaxy-Eyes Cipher Dragon" 1 "rank8"),
  (Card "S:P Little Knight" 1 "link"),
  (Card "I:P Masquerena" 1 "link"),
  (Card "Accesscode Talker" 1 "link"),
  (Card "Underworld Goddess of the Closed World" 1 "link"),
  (Card "Salamangreat Almiraj" 1 "link"),
  (Card "Hieratic Seal of the Heavenly Spheres" 1 "link")
)
$emaSide = @(
  (Card "Droll & Lock Bird" 1 "handtrap"), (Card "Ash Blossom & Joyous Spring" 2 "handtrap"),
  (Card "Evenly Matched" 2 "going-2nd"), (Card "Nibiru, the Primal Being" 1 "going-2nd"),
  (Card "There Can Be Only One" 1 "floodgate"), (Card "Summon Limit" 1 "floodgate"),
  (Card "Lightning Storm" 1 "going-2nd"), (Card "Dark Ruler No More" 1 "going-2nd"),
  (Card "Vanity's Fiend" 1 "lock"), (Card "Kuraz the Light Monarch" 1 "going-2nd"),
  (Card "Escalation of the Monarchs" 1 "going-1st")
)
$ema = [ordered]@{
  id = "ema"; title = "Ema final"; subtitle = "Demiurgo Ema + Extra"
  format = "TCG Advanced · Extra Deck"; plan = "Versão Ema — compras P3."; notes = @("Não priorize antes de Domain.")
  main = $emaMain; extra = $emaExtra; side = $emaSide
}

# Validate counts
foreach ($v in @($final, $meu, $domain, $ema)) {
  Write-Host "$($v.id) main=$(CountQty $v.main) extra=$(CountQty $v.extra) side=$(CountQty $v.side)"
}
foreach ($p in $final.sideGuide) {
  $o = CountQty $p.out; $i = CountQty $p.inn
  if ($o -ne $i) { throw "plan $($p.title) $o/$i" }
}

# --- SHOP: everything missing ---
$need = @{}
function AddNeed($name, $qty, $source) {
  if (-not $need.ContainsKey($name)) { $need[$name] = @{ qty = 0; sources = New-Object System.Collections.Generic.List[string] } }
  if ($qty -gt $need[$name].qty) { $need[$name].qty = [int]$qty }
  if (-not $need[$name].sources.Contains($source)) { $need[$name].sources.Add($source) }
}
foreach ($pair in @(@($final, "final"), @($domain, "domain"), @($ema, "ema"))) {
  $v = $pair[0]; $src = $pair[1]
  foreach ($sec in @("main", "side", "extra")) {
    foreach ($c in $v.$sec) { AddNeed $c.name ([int]$c.qty) $src }
  }
}
AddNeed "Thestalos the Mega Monarch" 1 "final"

$shop = @()
foreach ($name in ($need.Keys | Sort-Object)) {
  $want = [int]$need[$name].qty
  $have = Own $name
  $buy = $want - $have
  if ($buy -le 0) { continue }
  $sources = @($need[$name].sources)
  $c = $byName[$name]
  if (-not $c) { Write-Host "NOAPI $name"; continue }
  $isExtra = $c.type -match "Fusion|Synchro|Xyz|Link"
  $priority = 2
  if ($sources -contains "final" -or $name -in @("Evenly Matched", "Lightning Storm", "There Can Be Only One", "Thestalos the Mega Monarch", "Erebus the Underworld Monarch", "Summon Limit", "Dark Ruler No More", "Escalation of the Monarchs", "Strike of the Monarchs")) {
    # final gaps and domain staples user lacks
    if ($sources -contains "final" -or $name -in @("Evenly Matched", "Lightning Storm", "There Can Be Only One", "Thestalos the Mega Monarch", "Erebus the Underworld Monarch")) { $priority = 1 }
    else { $priority = 2 }
  }
  if (($sources -contains "ema" -and $sources -notcontains "final" -and $sources -notcontains "domain") -or $isExtra -or $name -in @("Demiurge Ema", "Photon Emperor", "Steel-Stringed Sacrifice", "Nibiru, the Primal Being")) {
    # if also in domain keep lower priority unless only ema
    if ($sources -notcontains "domain" -and $sources -notcontains "final") { $priority = 3 }
    elseif ($isExtra -or $name -in @("Demiurge Ema", "Photon Emperor", "Steel-Stringed Sacrifice")) { $priority = 3 }
  }
  if ($isExtra) { $priority = 3 }
  $group = if ($priority -eq 3) { "ema" } else { "domain" }
  $why = if ($have -gt 0) { "Você tem $have — comprar mais $buy (meta $want). Listas: $($sources -join ', ')." } else { "Você não tem — comprar $buy. Listas: $($sources -join ', ')." }
  $shop += [ordered]@{
    qty = $buy; need = $buy; have = $have; want = $want; name = $name; namePt = (N $name)
    id = $c.id; type = $c.type; priority = $priority; group = $group; why = $why
    image = "images/$($c.id).jpg"; substitutes = @(); noGoodSub = $false; sources = $sources
  }
  $out = "images\$($c.id).jpg"
  if (-not (Test-Path $out)) {
    try { Invoke-WebRequest -Uri "https://images.ygoprodeck.com/images/cards_small/$($c.id).jpg" -OutFile $out -UseBasicParsing; Start-Sleep -Milliseconds 35 } catch {}
  }
}
$shop = $shop | Sort-Object priority, group, namePt

Write-Host "SHOP $($shop.Count)"
$shop | ForEach-Object { "P$($_.priority) $($_.need)x $($_.namePt) (tem $($_.have))" }

$payload = [ordered]@{
  brand = "Monarca 2026"
  inventoryNote = "Compras = apenas cartas que faltam (Final + Domain + Ema). P1 agora · P2 Domain · P3 Ema/Extra."
  shop = @($shop)
  owned = $owned
  versions = @($final, $meu, $domain, $ema)
}
[System.IO.File]::WriteAllText((Join-Path (Get-Location) "deck-data.js"), "window.MONARCA_DECK = $($payload | ConvertTo-Json -Depth 18);`n", [System.Text.UTF8Encoding]::new($false))

WriteYdk "Monarca-final.ydk" $final.main $final.extra $final.side
WriteYdk "Monarca-domain-inicial.ydk" $domain.main $domain.extra $domain.side
WriteYdk "Monarca-ema-final.ydk" $ema.main $ema.extra $ema.side

$md = @("# Lista de compras (só o que falta)", "", "## Prioridade 1", "", "| Qtd | Carta | Tem | Meta |", "|-----|-------|-----|------|")
foreach ($s in $shop | Where-Object priority -eq 1) { $md += "| $($s.need) | $($s.namePt) | $($s.have) | $($s.want) |" }
$md += "", "## Prioridade 2 — Domain", "", "| Qtd | Carta | Tem | Meta |", "|-----|-------|-----|------|"
foreach ($s in $shop | Where-Object priority -eq 2) { $md += "| $($s.need) | $($s.namePt) | $($s.have) | $($s.want) |" }
$md += "", "## Prioridade 3 — Ema / Extra", "", "| Qtd | Carta | Tem | Meta |", "|-----|-------|-----|------|"
foreach ($s in $shop | Where-Object priority -eq 3) { $md += "| $($s.need) | $($s.namePt) | $($s.have) | $($s.want) |" }
[System.IO.File]::WriteAllText((Join-Path (Get-Location) "compras.md"), ($md -join "`n"), [System.Text.UTF8Encoding]::new($false))
Write-Host "DONE"
