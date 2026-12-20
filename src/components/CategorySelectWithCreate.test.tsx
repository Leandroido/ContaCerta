import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import type { ProductCategory, ProductCategoryInput } from '@/src/types/ledger';

function CategorySelectHarness({
  initialValue = '',
  categories = ['Doces', 'Salgados'],
  onCreateCategory,
}: {
  initialValue?: string;
  categories?: string[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <CategorySelectWithCreate
      value={value}
      onChange={setValue}
      categories={categories}
      onCreateCategory={onCreateCategory}
      ariaLabel="Categoria do produto"
    />
  );
}

describe('CategorySelectWithCreate', () => {
  it('seleciona categoria existente na lista suspensa', async () => {
    const user = userEvent.setup();
    render(<CategorySelectHarness />);

    const select = screen.getByRole('combobox', { name: 'Categoria do produto' });
    expect(select).toBeInTheDocument();

    await user.selectOptions(select, 'Doces');
    expect(select).toHaveValue('Doces');
  });

  it('alterna para modo texto ao clicar em Nova e salva nova categoria no banco', async () => {
    const user = userEvent.setup();
    const onCreateCategory = vi.fn(async (input: ProductCategoryInput) => ({
      id: 'cat_3',
      name: input.name,
      createdAtMs: 1,
      updatedAtMs: 1,
    } as ProductCategory));

    render(<CategorySelectHarness onCreateCategory={onCreateCategory} />);

    await user.click(screen.getByRole('button', { name: 'Criar nova categoria' }));
    const input = screen.getByRole('textbox', { name: 'Categoria do produto' });
    expect(input).toBeInTheDocument();

    await user.type(input, 'Bebidas');
    await user.click(screen.getByRole('button', { name: 'Salvar categoria no banco' }));

    expect(onCreateCategory).toHaveBeenCalledWith({ name: 'Bebidas' });
  });

  it('permite alternar para Nova via sentinel do select e voltar para a lista', async () => {
    const user = userEvent.setup();
    render(<CategorySelectHarness />);

    const select = screen.getByRole('combobox', { name: 'Categoria do produto' });
    await user.selectOptions(select, '__new_category__');

    expect(screen.getByRole('textbox', { name: 'Categoria do produto' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voltar para a lista de categorias' }));
    expect(screen.getByRole('combobox', { name: 'Categoria do produto' })).toBeInTheDocument();
  });
});
