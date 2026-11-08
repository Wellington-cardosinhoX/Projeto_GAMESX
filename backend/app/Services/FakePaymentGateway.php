<?php

namespace App\Services;

class FakePaymentGateway
{
    /**
     * @return array{status: string, transaction_id: string, message: string}
     */
    public function process(string $method, ?string $cardLastFour = null): array
    {
        $status = match ($method) {
            'credit' => $this->creditCardStatus($cardLastFour),
            'pix', 'boleto' => 'aprovado',
            default => 'recusado',
        };

        return [
            'status' => $status,
            'transaction_id' => 'FAKE-'.str()->upper(str()->random(12)),
            'message' => match ($status) {
                'aprovado' => 'Pagamento aprovado com sucesso.',
                'pendente' => 'Pagamento aguardando confirmação.',
                default => 'Pagamento recusado pela simulação.',
            },
        ];
    }

    private function creditCardStatus(?string $lastFour): string
    {
        return match ($lastFour) {
            '0000' => 'recusado',
            '1111' => 'pendente',
            default => 'aprovado',
        };
    }
}
