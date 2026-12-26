'use strict';
const $ = s => document.querySelector(s);
const login = $('#login'), view = $('#view'), modal = $('dialog');
const roles = { student:'Étudiant', teacher:'Enseignant', admin:'Administrateur' };
const sections = {
    profile:'Mon profil', grades:'Notes', absences:'Absences', timetable:'Emploi du temps',
    modules:'Modules', enrollments:'Inscriptions', students:'Étudiants', teachers:'Enseignants',
    programs:'Filières', announcements:'Annonces', notifications:'Notifications', graph:'Relations'
};
const schemas = {
    grades:'enrollment_id grade evaluation_type evaluation_date',
    absences:'enrollment_id absence_date duration_hours justified justification',
    timetable:'module_id teacher_id day_of_week start_time end_time room',
    modules:'name code program_id teacher_id', programs:'name description',
    students:'full_name email student_code program_id academic_year password',
    teachers:'full_name email password', announcements:'title content'
};
const labels = {
    full_name:'Nom complet',email:'Adresse e-mail',student_code:'Code étudiant',program_id:'Filière',
    academic_year:'Année universitaire',created_at:'Création',name:'Nom',code:'Code',id:'ID',
    grade:'Note',evaluation_type:'Évaluation',evaluation_date:'Date',arithmetic_mean:'Moyenne indicative',
    enrollment_id:'Inscription',module_id:'Module',absence_date:'Date',duration_hours:'Durée (h)',
    justified:'Justifiée',justification:'Justification',teacher_id:'Enseignant',teacher:'Enseignant',
    day_of_week:'Jour',start_time:'Début',end_time:'Fin',room:'Salle',description:'Description',
    title:'Titre',content:'Contenu',password:'Mot de passe (12 caractères minimum)',relationship:'Relation',
    related:'Nom',STUDIES_IN:'Filière',STUDIES_WITH:'Camarade',ENROLLED_IN:'Module'
};
const days = {Monday:'Lundi',Tuesday:'Mardi',Wednesday:'Mercredi',Thursday:'Jeudi',Friday:'Vendredi',Saturday:'Samedi'};
const refs = { enrollment_id:'enrollments',teacher_id:'teachers',module_id:'modules',program_id:'programs' };
const optional = ['description','evaluation_type','evaluation_date','justification','room'];
let token, role, current, version = 0, lookups = {};
function el(tag, text, cls) {
    const item = document.createElement(tag);
    if (text != null) item.textContent = text;
    if (cls) item.className = cls;
    return item;
}
function button(text, action, cls) {
    const b = el('button',text,cls);
    b.onclick = action;
    return b;
}
function message(error) { $('#notice').textContent = error.message; }
async function api(path, body, method = body ? 'POST' : 'GET') {
    const headers = {'Content-Type':'application/json'};
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch('/api/' + path, {method,headers,body:JSON.stringify(body)});
    const json = await response.json();
    if (response.status === 401 && token) location.reload();
    if (!response.ok) throw new Error(response.status + ' · ' + json.message);
    return json;
}
api('health').then(() => {
    $('footer').classList.add('online');
    $('#health').textContent = 'en ligne';
}).catch(() => $('#health').textContent = 'indisponible');
$('#eye').onclick = () => {
    const field = login.elements.password;
    field.type = field.type === 'password' ? 'text' : 'password';
    $('#eye').setAttribute('aria-label',field.type === 'text' ? 'Masquer' : 'Afficher');
};
$('#logout').onclick = () => { token = null; location.reload(); };
$('#reload').onclick = () => openPage(current);
$('#cancel').onclick = () => modal.close();
login.onsubmit = async event => {
    event.preventDefault();
    $('#error').textContent = '';
    $('#login .primary').disabled = true;
    try {
        const result = await api('auth/login',Object.fromEntries(new FormData(login)));
        token = result.token;
        role = result.role;
        login.reset();
        $('#gate').hidden = true;
        $('#desk').hidden = false;
        $('#logo').append($('.brand'));
        $('#roleName').textContent = roles[role].toUpperCase();
        const pages = ['profile','grades','absences','timetable','announcements'];
        if (role === 'student') pages.push('notifications','graph');
        else pages.push('modules','enrollments');
        if (role === 'admin') pages.push('students','teachers','programs');
        for (const key of pages) {
            const b = button(sections[key],() => openPage(key));
            b.dataset.key = key;
            $('nav').append(b);
        }
        openPage('profile');
    } catch (error) { $('#error').textContent = error.message; }
    finally { $('#login .primary').disabled = false; }
};

function showValue(key, value) {
    if (value == null) return '—';
    if (key === 'justified') return value ? 'Oui' : 'Non';
    if (key === 'day_of_week') return days[value];
    if (key === 'relationship') return labels[value];
    return lookups[key]?.get(value) ?? String(value);
}
function table(rows, edit = false) {
    if (!rows.length) return el('p','Aucun résultat.');
    const box = el('div',null,'scroll'), grid = el('table'), header = el('tr');
    const keys = [...new Set(rows.flatMap(Object.keys))];
    if (edit) header.append(el('th','Action'));
    for (const key of keys) header.append(el('th',labels[key] || key));
    grid.append(header);
    for (const row of rows) {
        const tr = el('tr');
        if (edit) {
            const td = el('td');
            td.append(button('Modifier',() => editor(row)));
            tr.append(td);
        }
        for (const key of keys) tr.append(el('td',showValue(key,row[key])));
        grid.append(tr);
    }
    box.append(grid);
    return box;
}
async function loadRefs(key) {
    const result = {};
    for (const field of (schemas[key] || '').split(' ')) {
        if (!Object.hasOwn(refs,field)) continue;
        const {data} = await api('staff/' + refs[field]);
        result[field] = new Map(data.map(r => [r.id, '#' + r.id + ' · ' +
            (r.name || r.full_name) + (r.module_id ? ' · Module ' + r.module_id + ' · ' + r.academic_year : '')]));
    }
    return result;
}
async function openPage(key) {
    const request = ++version;
    current = key;
    lookups = {};
    $('#notice').textContent = '';
    $('#title').textContent = sections[key];
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('selected',b.dataset.key === key));
    view.replaceChildren(el('p','Chargement…'));
    const staff = role !== 'student';
    const edit = staff && Object.hasOwn(schemas,key) &&
        (role === 'admin' || ['grades','absences','announcements'].includes(key));
    const paths = {profile:'auth/me',graph:'neo4j/students/graph',announcements:'announcements'};
    try {
        const [{data},references] = await Promise.all([
            api(paths[key] || (staff ? 'staff/' : '') + key), edit ? loadRefs(key) : {}
        ]);
        if (request !== version) return;
        lookups = references;
        view.replaceChildren();
        if (key === 'profile') {
            const card = el('article',null,'card');
            card.append(el('h3',data.full_name));
            for (const [k,v] of Object.entries(data)) {
                if (['modules','full_name','program_id'].includes(k)) continue;
                const line = el('p');
                line.append(el('strong',k === 'program' ? 'Filière' : labels[k]),String(k === 'program' ? v?.name ?? '—' : v ?? '—'));
                card.append(line);
            }
            view.append(card);
            if (data.modules) view.append(el('h3','Mes modules'),table(data.modules));
            return;
        }
        const tools = el('div',null,'tools'), content = el('div'), search = el('input');
        search.placeholder = 'Rechercher…';
        search.type = 'search';
        tools.append(search);
        if (edit) tools.append(button(key === 'announcements' ? 'Publier' : '+ Ajouter',() => editor(),'primary'));
        view.append(tools,content);
        const filter = el('select');
        if (key === 'notifications') {
            filter.add(new Option('Toutes les notifications',''));
            filter.add(new Option('Non lues','false'));
            filter.add(new Option('Lues','true'));
            tools.append(filter);
        }
        const render = () => {
            const q = search.value.toLowerCase();
            const rows = data.filter(row => !filter.value || String(row.read) === filter.value)
                .filter(row => JSON.stringify(row).toLowerCase().includes(q) ||
                Object.entries(row).some(([k,v]) => showValue(k,v).toLowerCase().includes(q)));
            content.replaceChildren();
            if (!rows.length) return content.append(el('p','Aucun résultat.'));
            if (key === 'graph') return content.append(table(rows.map(r => ({relationship:r.relationship,related:r.related.name,id:r.related.id}))));
            if (key === 'absences' && !staff) {
                for (const r of rows) content.append(el('h3',r.name + ' · ' + r.academic_year),
                    el('p',r.known_hours + ' h connues · ' + r.justified + ' justifiées · ' + r.unjustified + ' non justifiées'),table(r.absences));
            } else if (['announcements','notifications'].includes(key)) {
                for (const r of rows) {
                    const card = el('article',null,'card');
                    card.append(el('small',new Date(r.createdAt).toLocaleDateString('fr-FR')),el('h3',r.title),el('p',r.content));
                    if (key === 'notifications') card.append(button(r.read ? 'Marquer comme non lue' : 'Marquer comme lue',async () => {
                        if (!confirm('Modifier cette notification dans la base locale ?')) return;
                        try {
                            await api('notifications/' + encodeURIComponent(r._id) + '/read',{read:!r.read},'PATCH');
                            if (current === key) openPage(key);
                        } catch (error) { message(error); }
                    }));
                    content.append(card);
                }
            } else content.append(table(rows,edit));
        };
        filter.onchange = render;
        search.oninput = render;
        render();
    } catch (error) { if (request === version) { view.replaceChildren(); message(error); } }
}
function editor(row) {
    const key = current, form = $('#editor'), fields = $('#fields');
    $('#warning').textContent = '';
    $('#editor h3').textContent = sections[key] + (row ? ' · Modifier' : ' · Ajouter');
    fields.replaceChildren();
    for (const name of schemas[key].split(' ')) {
        if (row && ['password','enrollment_id'].includes(name)) continue;
        const label = el('label',labels[name]);
        const options = lookups[name] || (name === 'day_of_week' ? new Map(Object.entries(days)) :
            name === 'justified' ? new Map([['0','Non'],['1','Oui']]) : null);
        const input = el(options ? 'select' : ['content','description','justification'].includes(name) ? 'textarea' : 'input');
        input.name = name;
        input.required = !optional.includes(name);
        if (options) {
            input.add(new Option('Choisir…',''));
            for (const [value,text] of options) input.add(new Option(text,value));
        } else if (input.tagName === 'INPUT') {
            input.type = name.endsWith('_date') ? 'date' : name.endsWith('_time') ? 'time' :
                ['password','email'].includes(name) ? name : 'text';
            if (input.type === 'time') input.step = 1;
            if (name === 'password') { input.minLength = 12; input.autocomplete = 'new-password'; }
        }
        input.value = row?.[name] ?? '';
        label.append(input);
        fields.append(label);
    }
    form.onsubmit = async event => {
        event.preventDefault();
        const body = {};
        for (let [name,v] of new FormData(form)) {
            if (name === 'justified' && row && String(row[name]) === v) continue;
            if (name === 'justified') v = v === '1';
            if (name.endsWith('_time') && v.length === 5) v += ':00';
            if (['grade','duration_hours'].includes(name)) v = v.replace(',','.');
            if (row && name !== 'justified' && String(row[name] ?? '') === String(v) && !name.endsWith('_time')) continue;
            body[name] = v === '' ? null : v;
        }
        if (!Object.keys(body).length) return modal.close();
        const save = $('#editor .primary');
        save.disabled = true;
        try {
            await api('staff/' + key + (row ? '/' + row.id : ''),body,row ? 'PATCH' : 'POST');
            modal.close();
            await openPage(key);
        } catch (error) { $('#warning').textContent = error.message; }
        finally { save.disabled = false; }
    };
    modal.showModal();
}
