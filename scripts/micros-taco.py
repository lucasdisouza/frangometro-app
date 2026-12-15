#!/usr/bin/env python3
"""Gera os micronutrientes da biblioteca a partir da planilha oficial da TACO.

Fonte: NEPA/Unicamp, Tabela Brasileira de Composição de Alimentos, 4ª edição
revisada e ampliada (2011), planilha pública em
https://www.nepa.unicamp.br/arquivo/uploads/taco-4a-edicao/taco-4a-edicao-2/
(reprodução permitida com citação da fonte). Baixe a planilha e rode:
  python3 scripts/micros-taco.py caminho/para/taco.xlsx

Casamento conservador dos itens `fonte: TACO` de src/data/alimentos.json:
1. nome normalizado idêntico e único na TACO; ou
2. macros da biblioteca iguais aos da TACO (dentro do arredondamento) com
   candidato único de maior sobreposição de palavras do nome; ou
3. exceções manuais verificadas abaixo (mesmo alimento, fibra arredondada
   diferente na biblioteca / nome truncado na planilha).
Sem casamento confiável, o item fica SEM micros (ausente != zero).
"Tr" (traço) na TACO vira 0 presente; "NA" (não analisado) fica ausente.
Vitamina A: RAE; sem RAE, RE; sem RE, retinol (todos mcg/100 g).
"""
import json
import re
import sys
import unicodedata

import openpyxl

# nome na biblioteca -> código TACO (verificado à mão contra os macros)
MANUAL = {
    "Feijoada": 540,  # nome truncado ("L") na planilha; macros idênticos
    "Pernil suíno assado": 435,  # Porco, pernil, assado
    "Tangerina (mexerica)": 251,  # Tangerina, Poncã, crua
    "Abobrinha cozida": 70,  # Abobrinha, italiana, cozida
}

COLS = {  # coluna (0-based) na aba CMVCol -> chave em micros_100g
    "calcio_mg": 11, "magnesio_mg": 12, "ferro_mg": 16, "sodio_mg": 17,
    "potassio_mg": 18, "zinco_mg": 20, "vitc_mg": 28,
}
DECIMALS = {"ferro_mg": 2, "zinco_mg": 2, "vitc_mg": 1}


def num(v):
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, str) and v.strip() == "Tr":
        return 0.0
    return None


def norm(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]", "", s.lower())


def tokens(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return set(re.findall(r"[a-z0-9]+", s)) - {"de", "da", "do", "com", "e", "a", "o", "em", "sem"}


def load_taco(path):
    ws = openpyxl.load_workbook(path, data_only=True)["CMVCol taco3"]
    items = []
    for r in ws.iter_rows(min_row=4, values_only=True):
        if not isinstance(r[0], (int, float)):
            continue
        micros = {}
        for key, col in COLS.items():
            v = num(r[col])
            if v is not None:
                micros[key] = round(v, DECIMALS.get(key, 1))
        vita = num(r[23])  # RAE
        if vita is None:
            vita = num(r[22])  # RE
        if vita is None:
            vita = num(r[21])  # retinol
        if vita is not None:
            micros["vita_mcg"] = round(vita)
        items.append({
            "codigo": int(r[0]), "nome": (r[1] or "").strip(),
            "kcal": num(r[3]), "prot": num(r[5]), "fat": num(r[6]),
            "carb": num(r[8]), "fiber": num(r[9]), "micros": micros,
        })
    return items


def macro_ok(lib, t):
    pairs = [(lib["kcal_100g"], t["kcal"], 0.6), (lib["proteina_g_100g"], t["prot"], 0.06),
             (lib["carboidrato_g_100g"], t["carb"], 0.06), (lib["gordura_g_100g"], t["fat"], 0.06),
             (lib["fibra_g_100g"], t["fiber"], 0.06)]
    return t["kcal"] is not None and all(v is None or abs(a - v) <= tol for a, v, tol in pairs)


def match(lib, taco, by_name, by_code):
    if lib["nome"] in MANUAL:
        return by_code[MANUAL[lib["nome"]]]
    exact = by_name.get(norm(lib["nome"]))
    if exact and len(exact) == 1:
        return exact[0]
    it = tokens(lib["nome"])
    scored = [(len(it & tokens(t["nome"])), t) for t in taco if macro_ok(lib, t)]
    scored = [s for s in scored if s[0] >= 1]
    if not scored:
        return None
    best = max(s[0] for s in scored)
    top = [t for s, t in scored if s == best]
    return top[0] if len(top) == 1 else None


def main():
    taco = load_taco(sys.argv[1] if len(sys.argv) > 1 else ".tmp/taco.xlsx")
    by_name, by_code = {}, {}
    for t in taco:
        by_name.setdefault(norm(t["nome"]), []).append(t)
        by_code[t["codigo"]] = t
    path = "src/data/alimentos.json"
    lib = json.load(open(path))
    matched, missed = 0, []
    for item in lib:
        item.pop("micros_100g", None)
        item.pop("taco_codigo", None)
        if item["fonte"] != "TACO":
            continue
        t = match(item, taco, by_name, by_code)
        if t is None:
            missed.append(item["nome"])
            continue
        item["taco_codigo"] = t["codigo"]
        if t["micros"]:
            item["micros_100g"] = t["micros"]
        matched += 1
    with open(path, "w") as f:
        json.dump(lib, f, ensure_ascii=False, indent=1)
        f.write("\n")
    total = sum(1 for i in lib if i["fonte"] == "TACO")
    print(f"casaram {matched}/{total}; sem micro: {missed}")


if __name__ == "__main__":
    main()
