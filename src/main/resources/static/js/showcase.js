let aktiverFilter = 'alle';
let aktiverGutscheinCode = null;
let aktiverRabattProzent = 0;

function setzeFilter(filter) {
    aktiverFilter = filter;
    document.querySelectorAll('.filter-chip').forEach(btn => btn.classList.remove('active'));
    const aktiverBtn = document.getElementById('chip-' + filter);
    if (aktiverBtn) aktiverBtn.classList.add('active');
    produkteFilternUndRendern();
}

function produkteFilternUndRendern() {
    let liste = [...geladeneProdukte];

    if (aktiverFilter === 'sale') {
        liste = liste.filter(p => p.alterPreis && Number(p.alterPreis) > Number(p.preis));
    } else if (aktiverFilter === 'lager') {
        liste = liste.filter(p => p.lagerbestand > 0);
    }

    const sort = document.getElementById('sortSelect').value;
    if (sort === 'preis-asc') {
        liste.sort((a, b) => Number(a.preis) - Number(b.preis));
    } else if (sort === 'preis-desc') {
        liste.sort((a, b) => Number(b.preis) - Number(a.preis));
    }

    renderProduktGrid(liste);
}

function gutscheinAnwenden() {
    if (aktiverGutscheinCode !== null) {
        zeigeToast('Es ist bereits ein Gutschein aktiv! Bitte zuerst entfernen.', true);
        return;
    }

    const input = document.getElementById('gutscheinInput');
    const code = input.value.trim().toUpperCase();
    const infoBox = document.getElementById('rabattInfo');

    // Verhindert kombinierte Strings oder Sonderzeichen (z. B. durch Skripte)
    if (!/^[A-Z0-9]{4,15}$/.test(code)) {
        zeigeToast('Ungültiges Code-Format (nur ein Code erlaubt).', true);
        return;
    }

    if (code === 'SAVE10') {
        aktiverGutscheinCode = 'SAVE10';
        aktiverRabattProzent = 10;
    } else if (code === 'STUDENT20') {
        aktiverGutscheinCode = 'STUDENT20';
        aktiverRabattProzent = 20;
    } else {
        zeigeToast('Ungültiger Code (Tipp: SAVE10 oder STUDENT20)', true);
        return;
    }

    input.disabled = true;
    infoBox.innerHTML =
        '<span>Gutschein <strong>' + aktiverGutscheinCode + '</strong> (' + aktiverRabattProzent + ' %) aktiv</span> ' +
        '<a href="#" onclick="gutscheinEntfernen(); return false;" style="color:#b91c1c; margin-left:8px;">[Entfernen]</a>';
    infoBox.classList.remove('hidden');
    zeigeToast('Gutschein ' + aktiverGutscheinCode + ' eingelöst!');
    ladeWarenkorb();
}

function gutscheinEntfernen(stumm = false) {
    aktiverGutscheinCode = null;
    aktiverRabattProzent = 0;
    const input = document.getElementById('gutscheinInput');
    input.value = '';
    input.disabled = false;
    document.getElementById('rabattInfo').classList.add('hidden');
    if (!stumm) {
        zeigeToast('Gutschein entfernt.');
        ladeWarenkorb();
    }
}
