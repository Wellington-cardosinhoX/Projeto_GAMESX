<?php

namespace Tests\Unit\Services;

use App\Services\FakePaymentGateway;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class FakePaymentGatewayTest extends TestCase
{
    #[DataProvider('paymentScenarios')]
    public function test_returns_expected_result_for_each_payment_scenario(
        string $method,
        ?string $lastFour,
        string $expectedStatus,
        string $expectedMessage,
    ): void {
        $gateway = new FakePaymentGateway;

        $result = $gateway->process($method, $lastFour);

        $this->assertSame($expectedStatus, $result['status']);
        $this->assertSame($expectedMessage, $result['message']);
        $this->assertStringStartsWith('FAKE-', $result['transaction_id']);
        $this->assertSame(17, strlen($result['transaction_id']));
    }

    /**
     * @return array<string, array{string, string|null, string, string}>
     */
    public static function paymentScenarios(): array
    {
        return [
            'cartão aprovado' => [
                'credit',
                '4242',
                'aprovado',
                'Pagamento aprovado com sucesso.',
            ],
            'cartão pendente' => [
                'credit',
                '1111',
                'pendente',
                'Pagamento aguardando confirmação.',
            ],
            'cartão recusado' => [
                'credit',
                '0000',
                'recusado',
                'Pagamento recusado pela simulação.',
            ],
            'pix aprovado' => [
                'pix',
                null,
                'aprovado',
                'Pagamento aprovado com sucesso.',
            ],
            'boleto aprovado' => [
                'boleto',
                null,
                'aprovado',
                'Pagamento aprovado com sucesso.',
            ],
            'método desconhecido recusado' => [
                'desconhecido',
                null,
                'recusado',
                'Pagamento recusado pela simulação.',
            ],
        ];
    }
}
