"""Teste de navegador (automatizado, parcial).

Requer: pip install playwright && python -m playwright install chromium
Uso:    python -m http.server 8000   (noutra janela, na pasta do projeto)
        python tests/navegador-smoke.py
        (para outro endereço: E_APP_URL=http://127.0.0.1:8123/index.html python tests/navegador-smoke.py)

Não testa microfone, permissões reais, gravação nem telemóvel. Isso está em docs/testes-manuais.md.
"""
import os
import sys
from playwright.sync_api import sync_playwright

URL = os.environ.get('E_APP_URL', 'http://127.0.0.1:8000/index.html')
falhas = []


QUICK_SEEN = {'ok': False}


def entrar(page):
    """Se a app pedir o nome (primeiro arranque), responde, passa pelo teste de nível e espera pelo ecrã inicial."""
    page.wait_for_selector('.lesson-row, #first-name')
    if page.locator('#first-name').count():
        page.fill('#first-name', 'Teste')
        page.get_by_role('button', name='Continuar', exact=True).click()
        page.wait_for_selector('.quick-test')
        QUICK_SEEN['ok'] = True
        page.get_by_role('button', name='Continuar', exact=True).click()
        page.wait_for_selector('.lesson-row')


def check(cond, msg):
    print(('ok   - ' if cond else 'FALHOU - ') + msg)
    if not cond:
        falhas.append(msg)


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    erros = []
    page.on('pageerror', lambda e: erros.append(str(e)))

    page.goto(URL)
    page.evaluate('() => localStorage.clear()')
    page.reload()
    check(page.locator('#first-name').count() == 1, 'primeiro arranque pede o nome')
    entrar(page)
    check(QUICK_SEEN['ok'], 'teste de nível aparece logo após o nome')
    check(page.get_by_text('Por validar').count() > 0, 'inglês aparece como conteúdo "por validar"')
    check(page.get_by_text('ficam ativas depois').count() > 0, 'aviso de conteúdo em validação visível')

    # Escrita: não prevista não é erro; contagem de tentativas
    page.evaluate("""() => { window.__res = null;
      Exercises.render({type:'write', competency:'writing', prompt:'Teste', accept:['hello my name is ana'], answer:'Hello, my name is Ana.'},
      'en', document.getElementById('screen'), (ok, meta) => { window.__res = {ok, attempts: meta.attempts}; }); }""")
    page.fill('.write-input', 'Hi there Ana')
    page.get_by_role('button', name='Verificar', exact=True).click()
    check(page.locator('.write-report').count() == 1, 'formulação não prevista mostra relatório')
    check(page.locator('.feedback.bad').count() == 0, 'formulação não prevista não é marcada como errada')
    page.fill('.write-input', 'hello my name is ana!')
    page.get_by_role('button', name='Verificar', exact=True).click()
    page.get_by_role('button', name='Continuar', exact=True).click()
    res = page.evaluate('() => window.__res')
    check(res and res['ok'] is True and res['attempts'] == 2, 'escrita registada com 2 tentativas')

    # Fala: aviso visível antes de qualquer microfone
    page.evaluate("""() => { Exercises.render({type:'speak', competency:'speaking', prompt:'Fala', say:'Good morning'},
      'en', document.getElementById('screen'), () => {}); }""")
    check(page.get_by_text('pode processar o áudio').count() > 0, 'aviso de reconhecimento de voz visível')
    check(page.get_by_text('podes responder por escrito').count() > 0, 'aviso indica alternativa escrita')
    page.evaluate('() => localStorage.clear()')

    # Conteúdo por validar: lições e diagnóstico desativados em francês e em inglês
    page.reload()
    entrar(page)
    for idioma in ['Francês', 'Inglês']:
        page.get_by_role('button', name=idioma).click()
        page.wait_for_selector('text=ficam ativas depois')
        check(page.get_by_text('Bonjour !').count() == 0 and page.get_by_text('Olá!').count() == 0,
              f'lições ocultas em {idioma} enquanto o conteúdo não for validado')
        page.get_by_text('Meu percurso e diagnóstico').click()
        page.wait_for_selector('text=ainda está em validação')
        check(not page.get_by_role('button', name='Fazer diagnóstico').is_enabled(),
              f'diagnóstico desativado em {idioma} enquanto o conteúdo não for validado')
        page.get_by_role('button', name='Voltar ao início').click()
        page.wait_for_selector('.lesson-row')

    check(not erros, 'sem erros de JavaScript' if not erros else f'erros de JavaScript: {erros}')
    browser.close()

print('\nTodos os testes de navegador passaram' if not falhas else f'\n{len(falhas)} falha(s)')
sys.exit(1 if falhas else 0)
