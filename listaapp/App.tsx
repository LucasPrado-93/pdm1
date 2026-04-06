import { FlashList } from '@shopify/flash-list';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View, Modal, Alert, Platform } from 'react-native';
import axios from "axios";
import { MaterialIcons } from '@expo/vector-icons';

const API_URL = Platform.OS === 'web' ? 'http://localhost:3000' : 'http://192.168.0.2:3000';

const normalizeId = (rawId: any) => {
  if (!rawId) return '';
  if (typeof rawId === 'string') return rawId;
  if (typeof rawId === 'object') {
    if ('$oid' in rawId) return rawId.$oid;
    if (typeof rawId.toHexString === 'function') return rawId.toHexString();
    const str = rawId.toString();
    const match = str.match(/^ObjectId\("([0-9a-fA-F]+)"\)$/);
    if (match) return match[1];
    return str;
  }
  return String(rawId);
};

type Produto = {
  _id?: string,
  nome: string,
  preco: number
}

export default function App() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [nomeProduto, setNomeProduto] = useState('');
  const [precoProduto, setPrecoProduto] = useState('');
  
  // Estados para edição
  const [mostraModalEdicao, setMostraModalEdicao] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState<Produto | null>(null);
  const [nomeEdit, setNomeEdit] = useState('');
  const [precoEdit, setPrecoEdit] = useState('');

  useEffect(() => {
    getProdutos();
  }, []);

  const getProdutos = async () => {
    try {
      const resposta = await axios.get(`${API_URL}/produtos`);
      const listaDeProdutos: Produto[] = [];
      for(let i = 0; i < resposta.data.length; i++) {
        const rawId = resposta.data[i]._id;
        listaDeProdutos.push({
          _id: normalizeId(rawId),
          nome: resposta.data[i].nome,
          preco: resposta.data[i].preco
        })
      }
      setProdutos(listaDeProdutos);
    } catch (error) {
      console.log('Erro no GET de produtos');
      console.log(error); 
    }
  }

  const addProduto = async () => {
    if (!nomeProduto.trim() || !precoProduto.trim()) {
      Alert.alert('Atenção', 'Informe nome e preço do produto');
      return;
    }

    const precoNumber = parseFloat(precoProduto.replace(',', '.'));
    if (Number.isNaN(precoNumber)) {
      Alert.alert('Atenção', 'Informe um preço válido');
      return;
    }

    try{
      const novoProduto = {
        nome: nomeProduto,
        preco: precoNumber
      }
      await axios.post(API_URL + '/produtos', novoProduto);
      await getProdutos();
      setNomeProduto('');
      setPrecoProduto('')
    } catch (erro) {
      console.log('Erro no POST de produto', erro);
      Alert.alert('Erro', 'Não foi possível adicionar o produto');
    }
  }

  const abrirEdicao = (produto: Produto) => {
    setProdutoEditando(produto);
    setNomeEdit(produto.nome);
    setPrecoEdit(produto.preco.toString());
    setMostraModalEdicao(true);
  }

  const atualizarProduto = async () => {
    if (!produtoEditando || !produtoEditando._id) return;
    
    try {
      const produtoAtualizado = {
        nome: nomeEdit,
        preco: parseFloat(precoEdit)
      }
      await axios.patch(`${API_URL}/produtos/${produtoEditando._id}`, produtoAtualizado);
      await getProdutos();
      cancelarEdicao();
      Alert.alert('Sucesso', 'Produto atualizado com sucesso!');
    } catch (erro) {
      console.log('Erro ao atualizar produto', erro);
      Alert.alert('Erro', 'Não foi possível atualizar o produto');
    }
  }

  const deletarProduto = async (produto: Produto) => {
    const id = normalizeId(produto._id);
    if (!id) {
      console.log('ID inválido para exclusão', produto);
      Alert.alert('Erro', 'ID inválido para exclusão');
      return;
    }

    try {
      console.log('Excluindo produto id=', id);
      await axios.delete(`${API_URL}/produtos/${encodeURIComponent(id)}`);
      await getProdutos();
      Alert.alert('Sucesso', 'Produto excluído com sucesso!');
    } catch (erro) {
      console.log('Erro ao deletar produto', erro);
      Alert.alert('Erro', 'Não foi possível excluir o produto');
    }
  }

  const cancelarEdicao = () => {
    setMostraModalEdicao(false);
    setProdutoEditando(null);
    setNomeEdit('');
    setPrecoEdit('');
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Lista de Produtos</Text>
        <Text style={styles.subtitle}>{produtos.length} produto{produtos.length !== 1 ? 's' : ''}</Text>
      </View>

      <View style={styles.formContainer}>
        <TextInput
          style={styles.input}
          value={nomeProduto}
          placeholder="Nome do produto"
          placeholderTextColor="#999"
          onChangeText={setNomeProduto}
        />
        <TextInput
          style={styles.input}
          value={precoProduto}
          placeholder="Preço"
          placeholderTextColor="#999"
          keyboardType="numeric"
          onChangeText={setPrecoProduto}
        />
        <TouchableOpacity style={styles.btnAdicionar} onPress={addProduto}>
          <Text style={styles.btnText}>Adicionar</Text>
        </TouchableOpacity>
      </View>

      { produtos.length > 0 ? (
        <FlashList
          data={produtos}
          estimatedItemSize={100}
          renderItem={({ item }) => 
            <View style={styles.itemCard}>
              <View>
                <Text style={styles.itemTitle}>{item.nome}</Text>
                <Text style={styles.itemSubtitle}>R$ {item.preco}</Text>
              </View>
              <View style={styles.itemButtons}>
                <TouchableOpacity 
                  style={styles.btnEditar}
                  onPress={() => abrirEdicao(item)}
                >
                  <MaterialIcons name="edit-square" size={20} color="#fff"/>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.btnRemover}
                  onPress={() => deletarProduto(item)}
                >
                  <MaterialIcons name="highlight-remove" size={20} color="#fff"/>
                </TouchableOpacity>
              </View>
            </View>
          }
        />
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Nenhum produto cadastrado ainda.</Text>
        </View>
      )}

      {/* Modal de Edição */}
      <Modal
        visible={mostraModalEdicao}
        transparent={true}
        animationType="slide"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitulo}>Editar Produto</Text>
            
            <TextInput
              style={styles.inputModal}
              value={nomeEdit}
              placeholder="Nome do produto"
              placeholderTextColor="#999"
              onChangeText={setNomeEdit}
            />
            
            <TextInput
              style={styles.inputModal}
              value={precoEdit}
              placeholder="Preço"
              placeholderTextColor="#999"
              keyboardType="numeric"
              onChangeText={setPrecoEdit}
            />
            
            <View style={styles.botoesModal}>
              <TouchableOpacity 
                style={styles.botaoSalvar}
                onPress={atualizarProduto}
              >
                <Text style={styles.btnText}>Salvar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.botaoCancelar}
                onPress={cancelarEdicao}
              >
                <Text style={styles.btnText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    padding: 20
  },
  header: {
    marginBottom: 20
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0f172a'
  },
  subtitle: {
    marginTop: 6,
    color: '#475569'
  },
  formContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    color: '#0f172a',
    backgroundColor: '#f8fafc'
  },
  btnAdicionar: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center'
  },
  btnText: {
    color: '#fff',
    fontWeight: '700'
  },
  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a'
  },
  itemSubtitle: {
    marginTop: 4,
    color: '#475569'
  },
  itemButtons: {
    flexDirection: 'row'
  },
  btnEditar: {
    backgroundColor: '#f97316',
    padding: 12,
    borderRadius: 12,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnRemover: {
    backgroundColor: '#ef4444',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyState: {
    marginTop: 20,
    alignItems: 'center'
  },
  emptyText: {
    color: '#64748b'
  },
  // Estilos do Modal
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 6
  },
  modalTitulo: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 18,
    textAlign: 'center',
    color: '#0f172a'
  },
  inputModal: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    fontSize: 16,
    backgroundColor: '#f8fafc'
  },
  botoesModal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10
  },
  botaoSalvar: {
    backgroundColor: '#16a34a',
    padding: 14,
    borderRadius: 12,
    width: '48%',
    alignItems: 'center'
  },
  botaoCancelar: {
    backgroundColor: '#475569',
    padding: 14,
    borderRadius: 12,
    width: '48%',
    alignItems: 'center'
  }
});
