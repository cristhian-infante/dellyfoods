<?php

namespace Database\Seeders;

use App\Models\Sucursal;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Personal de prueba (entorno local). Los hashes conservan las contraseñas
 * que ya usaban estos usuarios antes de recrear la base de datos.
 */
class UsuarioSeeder extends Seeder
{
    public function run(): void
    {
        $sucursales = Sucursal::pluck('id', 'codigo');

        foreach ($this->usuarios() as $data) {
            $user = User::firstOrNew(['username' => $data['username']]);
            $user->fill([
                'name' => $data['name'],
                'apellido' => $data['apellido'],
                'email' => $data['email'],
                'tipo_documento' => $data['tipo_documento'],
                'numero_documento' => $data['numero_documento'],
                'telefono' => $data['telefono'],
                'direccion' => $data['direccion'],
                'sucursal_id' => $data['sucursal'] ? $sucursales[$data['sucursal']] : null,
                'activo' => true,
            ]);
            // Se asigna el hash en crudo: el cast 'hashed' lo rechazaría si el costo bcrypt
            // del entorno es distinto (en tests BCRYPT_ROUNDS=4).
            $user->setRawAttributes(['password' => $data['password_hash']] + $user->getAttributes());
            $user->save();

            if ($data['rol']) {
                $user->syncRoles([$data['rol']]);
            }
        }
    }

    /** @return list<array<string, string|null>> */
    private function usuarios(): array
    {
        return [
            [
                'username' => 'CATARAMA',
                'name' => 'Carlos',
                'apellido' => 'Atarama Gonzalez',
                'email' => 'gerente@panaderia.pe',
                'tipo_documento' => 'dni',
                'numero_documento' => '999111001',
                'telefono' => '987654321',
                'direccion' => 'Urb. Centro',
                'sucursal' => null,
                'rol' => 'gerente_general',
                'password_hash' => '$2y$12$.zZCX9eP6NZdCy48qNQQIeA2b9SvHh1pt/.RpguIaszLFT/5X20Fa',
            ],
            [
                'username' => 'MGONZALEZ',
                'name' => 'María',
                'apellido' => 'Gonzalez Rodriguez',
                'email' => 'sup1@panaderia.pe',
                'tipo_documento' => 'dni',
                'numero_documento' => '999111002',
                'telefono' => '987654322',
                'direccion' => 'Av. Grau 100',
                'sucursal' => 'SUC-01',
                'rol' => 'supervisor',
                'password_hash' => '$2y$12$jnuPY4CQbEjT28jTOoBJourUydrO8S0uovP6gCRg6XcidQDd9iVFK',
            ],
            [
                'username' => 'LPEREZ',
                'name' => 'Luis',
                'apellido' => 'Perez Sanchez',
                'email' => 'cajero1@panaderia.pe',
                'tipo_documento' => 'dni',
                'numero_documento' => '999111003',
                'telefono' => '987654323',
                'direccion' => 'Av. Grau 110',
                'sucursal' => 'SUC-01',
                'rol' => 'cajero',
                'password_hash' => '$2y$12$OChYpU7utBG.PVI.yIZIYOolw5oVnVKg.C7D190g.LSMGH/grG2Lu',
            ],
            [
                'username' => 'AVENDEDORA',
                'name' => 'Ana',
                'apellido' => 'Rodriguez Silva',
                'email' => 'vendedor1@panaderia.pe',
                'tipo_documento' => 'dni',
                'numero_documento' => '999111004',
                'telefono' => '987654324',
                'direccion' => 'Av. Grau 115',
                'sucursal' => 'SUC-01',
                'rol' => 'vendedor',
                'password_hash' => '$2y$12$mR3r8wjrUZF/hjTRlEiuaOlt7Mf8q9ezBByakbiMk/lvUMjRqH3Ri',
            ],
            [
                'username' => 'PSANCHEZ',
                'name' => 'Pedro',
                'apellido' => 'Sanchez Gomez',
                'email' => 'prod1@panaderia.pe',
                'tipo_documento' => 'dni',
                'numero_documento' => '999111005',
                'telefono' => '987654325',
                'direccion' => 'Av. Grau 125',
                'sucursal' => 'SUC-01',
                'rol' => 'produccion',
                'password_hash' => '$2y$12$3uY2Tfe4yXFXUQitMaSrsuMdlIwQLfNG.tVQKNlIEd2RHuKQHdIqu',
            ],
            [
                'username' => 'LMARTINEZ',
                'name' => 'Laura',
                'apellido' => 'Martinez Torres',
                'email' => 'sup2@panaderia.pe',
                'tipo_documento' => 'dni',
                'numero_documento' => '999111006',
                'telefono' => '987654326',
                'direccion' => 'Calle Lima 456',
                'sucursal' => 'SUC-02',
                'rol' => 'supervisor',
                'password_hash' => '$2y$12$960ycGOxwRprYlS653dsqe8WFDH693e.VEhqSmjxqZRGeFjF5PkVe',
            ],
            [
                'username' => 'JLOPEZ',
                'name' => 'Jorge',
                'apellido' => 'Lopez Ramirez',
                'email' => 'vendedor2@panaderia.pe',
                'tipo_documento' => 'dni',
                'numero_documento' => '999111007',
                'telefono' => '987654327',
                'direccion' => 'Calle Lima 460',
                'sucursal' => 'SUC-02',
                'rol' => 'vendedor',
                'password_hash' => '$2y$12$RDbuBUPC1EixsOq0TORIje4.9fsPCgiG745WeCCwpS0LX9qwvGVWq',
            ],
        ];
    }
}
