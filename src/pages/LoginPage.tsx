import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';

/**
 * Página pública de login com autenticação Google.
 */
export function LoginPage() {
  const { signInWithGoogle, signingIn, authError } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6 sm:p-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-8">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900">ContaCerta</span>
      </header>

      <main className="max-w-5xl w-full mx-auto py-6 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-7 space-y-5 lg:space-y-6">
          <h1
            className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Controle de vendas para pagamento futuro com clareza total.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
            Cadastre produtos e clientes, registre itens vendidos a prazo, dê baixa em pagamentos parciais e emita o
            relatório individual de saldo devedor em qualquer dispositivo.
          </p>

          <ul className="space-y-2.5 text-sm text-slate-700 pt-1">
            <li className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Cadastro completo de produtos com unidade de medida e preço padrão</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Controle de itens vendidos, vencimentos e valor a receber por cliente</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Extrato individual imprimível, exportação em CSV e resumo para WhatsApp</span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5 sm:space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold text-slate-900">Acessar seu caderno online</h2>
              <p className="text-sm text-slate-600">
                Entre com sua conta Google para manter seus registros sincronizados na nuvem.
              </p>
            </div>

            {authError && (
              <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{authError}</div>
            )}

            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
            >
              <span>{signingIn ? 'Conectando...' : 'Entrar com Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-xs text-slate-500 leading-relaxed">
              O acesso ao sistema é exclusivo para usuários convidados por um administrador ou para a conta Master.
            </p>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-slate-400">
        ContaCerta · Gestão de Contas a Receber
      </footer>
    </div>
  );
}
