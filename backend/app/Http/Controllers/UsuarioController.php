<?php

namespace App\Http\Controllers;

use App\Http\Requests\UsuarioRequest;
use App\Http\Resources\UsuarioResource;
use App\Models\LogAuditoria;
use App\Models\Usuario;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** CRUD de usuários da equipe. Todas as rotas exigem perfil Admin (middleware can:admin). */
class UsuarioController extends Controller
{
    public function index()
    {
        return UsuarioResource::collection(Usuario::with('google')->orderBy('Nome')->get());
    }

    public function store(UsuarioRequest $request): JsonResponse
    {
        $v = $request->validated();
        $u = new Usuario(['Nome' => $v['nome'], 'Login' => $v['login'], 'Email' => $v['email'] ?? null]);
        $u->Perfil = $v['perfil'];          // campos sensíveis atribuídos explicitamente,
        $u->Ativo = $v['ativo'] ?? true;    // depois de validados
        $u->Senha = $v['senha'];            // vira hash Argon2id (cast "hashed")
        $u->save();
        LogAuditoria::registrar('criou', 'usuario', (string) $u->Codigo);

        return (new UsuarioResource($u))->response()->setStatusCode(201);
    }

    public function update(UsuarioRequest $request, Usuario $usuario)
    {
        $v = $request->validated();
        $eu = $request->user()->Codigo === $usuario->Codigo;
        if ($eu && ($v['perfil'] !== 'Admin' || ($v['ativo'] ?? true) === false)) {
            throw ValidationException::withMessages(['perfil' => 'Você não pode remover seu próprio acesso de administrador.']);
        }

        $usuario->fill(['Nome' => $v['nome'], 'Login' => $v['login'], 'Email' => $v['email'] ?? null]);
        $usuario->Perfil = $v['perfil'];
        $usuario->Ativo = $v['ativo'] ?? $usuario->Ativo;
        if (! empty($v['senha'])) {
            $usuario->Senha = $v['senha'];
            $usuario->TentativasFalhas = 0;
            $usuario->BloqueadoAte = null;
        }
        $usuario->save();
        LogAuditoria::registrar('alterou', 'usuario', (string) $usuario->Codigo);

        return new UsuarioResource($usuario->load('google'));
    }

    public function destroy(Request $request, Usuario $usuario): JsonResponse
    {
        if ($request->user()->Codigo === $usuario->Codigo) {
            return response()->json(['message' => 'Você não pode excluir a si mesmo.'], 409);
        }
        if ($usuario->newQuery()->getConnection()->table('atendimento')->where('CodUsuario', $usuario->Codigo)->exists()) {
            return response()->json(['message' => 'Este usuário registrou atendimentos. Desative-o em vez de excluir.'], 409);
        }
        $usuario->delete();
        LogAuditoria::registrar('excluiu', 'usuario', (string) $usuario->Codigo);

        return response()->json(null, 204);
    }
}
